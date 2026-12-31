import { _try } from 'funcio'
import { type MouseEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { STORAGE } from '../../constants/storage'
import type { ViewMode } from '../../constants/view'
import { useFileTransfers } from '../../hooks/useFileTransfers'
import { useFolderSizes } from '../../hooks/useFolderSizes'
import { useRecentEntries } from '../../hooks/useRecentEntries'
import { useShortcuts } from '../../hooks/useShortcuts'
import { useStoredChoice } from '../../hooks/useStoredChoice'
import { useFileWorkspace } from '../../lib/files'
import { errorMessage, previewType } from '../../lib/format'
import { createTranslator } from '../../lib/i18n'
import { openPath } from '../../lib/openEntry'
import { type Tag, useOrganizer } from '../../lib/organizer'
import { usePreferences } from '../../lib/preferences'
import { folderArchiveTarget } from '../../lib/archiveTargets'
import { filterEntries, matchingTagPaths, sortByRecency, sortEntries } from '../../lib/search'
import { applySelectionRange, invertedSelection, selectionRange } from '../../lib/selection'
import { isActivatableTarget } from '../../lib/shortcuts'
import { useClipboardStore } from '../../stores/clipboardStore'
import { useExplorerStore } from '../../stores/explorerStore'
import { effectiveFolderView, useFolderViewStore } from '../../stores/folderViewStore'
import type { SavedWorkspace, WorkspaceSnapshot } from '../../stores/productivityStore'
import { useRecentStore } from '../../stores/recentStore'
import { useSelectionStore } from '../../stores/selectionStore'
import type { FileEntry, SortDirection, SortKey } from '../../types/explorer'
import type { ArchiveFormat } from '../FileTools/formats'
import { compressEntries, extractEntry } from '../FileTools/run'
import { useEntryActions } from '../EntryDialogs/useEntryActions'
import { useInspection } from '../EntryDialogs/useInspection'
import { useFileSearch } from '../SavedSearches/useFileSearch'

type Anchor = { anchorX: number; anchorY: number }
type MenuState = Anchor & { entry: FileEntry }
const NO_ROOTS: string[] = []
const NO_TAGS: Tag[] = []
const NO_SIZES: Record<string, number> = {}

export function useFileBrowser(compact: boolean) {
  const preferences = usePreferences()
  const { language, showSize, showHidden, setShowHidden } = preferences
  const workspace = useFileWorkspace()
  const { entries, currentPath, navigateTo, locations } = workspace
  const organizer = useOrganizer()
  const { tags, taggedPaths } = organizer
  const selected = useSelectionStore((state) => state.selected)
  const setSelected = useSelectionStore((state) => state.setSelected)
  const recordRecent = useRecentStore((state) => state.record)
  const clipboard = useClipboardStore()
  const translate = useMemo(() => createTranslator(language), [language])
  const [defaultView, setDefaultView] = useStoredChoice(STORAGE.fileView, ['list', 'grid', 'details', 'compact'] as const, 'list')
  const [defaultSortKey, setDefaultSortKey] = useStoredChoice(STORAGE.sortKey, ['name', 'modified', 'created', 'accessed', 'type', 'size'] as const, 'name')
  const [defaultSortDirection, setDefaultSortDirection] = useStoredChoice(STORAGE.sortDirection, ['asc', 'desc'] as const, 'asc')
  const rememberFolder = useFolderViewStore((state) => state.remember)
  const folderView = useFolderViewStore((state) => (preferences.rememberFolderView ? state.folders[currentPath] : undefined))
  const { view, sortKey, sortDirection } = effectiveFolderView({ view: defaultView, sortKey: defaultSortKey, sortDirection: defaultSortDirection }, folderView)
  const setView = (next: ViewMode) => {
    setDefaultView(next)
    if (preferences.rememberFolderView) rememberFolder(currentPath, { view: next })
  }
  const setSortKey = (next: SortKey) => {
    setDefaultSortKey(next)
    if (preferences.rememberFolderView) rememberFolder(currentPath, { sortKey: next })
  }
  const setSortDirection = (next: SortDirection) => {
    setDefaultSortDirection(next)
    if (preferences.rememberFolderView) rememberFolder(currentPath, { sortDirection: next })
  }
  const [detailsValue, setDetailsValue] = useStoredChoice(STORAGE.detailsPane, ['true', 'false'] as const, 'false')
  const detailsPane = detailsValue === 'true'
  const setDetailsPane = (show: boolean) => setDetailsValue(show ? 'true' : 'false')
  const [query, setQuery] = useState('')
  const resolveTagPaths = useCallback(
    (groups: string[][]) => matchingTagPaths(groups, taggedPaths, (tagId) => tags.find((tag) => tag.id === tagId)?.name),
    [taggedPaths, tags]
  )
  const search = useFileSearch(query, currentPath, showHidden, !compact, entries, resolveTagPaths)
  const [menu, setMenu] = useState<MenuState | null>(null)
  const [backgroundMenu, setBackgroundMenu] = useState<Anchor | null>(null)
  const [activeEntry, setActiveEntry] = useState<FileEntry | null>(null)
  const inspection = useInspection()
  const actions = useEntryActions()
  const transfers = useFileTransfers({ copying: translate('copying'), moving: translate('moving') }, actions.setNotice)
  const [recentsToken, setRecentsToken] = useState(0)
  const [split, setSplit] = useState(false)
  const [secondaryPath, setSecondaryPath] = useState('')
  const [paneRevision, setPaneRevision] = useState(0)
  const [productivityOpen, setProductivityOpen] = useState(false)
  const snapshotWorkspace = (): WorkspaceSnapshot => ({
    paths: workspace.tabs.map((tab) => tab.path),
    activeIndex: Math.max(
      0,
      workspace.tabs.findIndex((tab) => tab.id === workspace.activeTabId)
    ),
    view,
    sortKey,
    sortDirection,
    query,
    detailsPane,
    split,
    secondaryPath: secondaryPath || currentPath,
    showHidden
  })
  const restoreWorkspace = ({ snapshot }: SavedWorkspace) => {
    useExplorerStore.getState().restoreWorkspace(snapshot.paths, snapshot.activeIndex)
    setDefaultView(snapshot.view)
    setDefaultSortKey(snapshot.sortKey)
    setDefaultSortDirection(snapshot.sortDirection)
    const restoredPath = snapshot.paths[snapshot.activeIndex]
    if (preferences.rememberFolderView && restoredPath)
      rememberFolder(restoredPath, { view: snapshot.view, sortKey: snapshot.sortKey, sortDirection: snapshot.sortDirection })
    setQuery(snapshot.query)
    search.refresh()
    setDetailsPane(snapshot.detailsPane)
    setSplit(snapshot.split)
    setSecondaryPath(snapshot.secondaryPath)
    setPaneRevision((value) => value + 1)
    setShowHidden(snapshot.showHidden)
    setSelected([])
    setActiveEntry(null)
  }
  const previousPath = useRef(currentPath)
  const selectionAnchor = useRef<string | null>(null)
  useEffect(() => {
    if (previousPath.current !== currentPath) {
      setSelected([])
      setActiveEntry(null)
      selectionAnchor.current = null
      previousPath.current = currentPath
    }
  }, [currentPath, setSelected])
  const recentRoots = useMemo(
    () =>
      locations
        ? [...new Set([locations.home, locations.desktop, locations.downloads, locations.documents, locations.pictures, locations.music, locations.videos])]
        : NO_ROOTS,
    [locations]
  )
  const recents = useRecentEntries({ enabled: compact, roots: recentRoots, limit: 40, includeHidden: showHidden, reloadToken: recentsToken })
  const folderSizes = useFolderSizes(compact ? recents.entries : entries, showSize)
  const searchRef = useRef<HTMLInputElement>(null)
  const tagsByPath = useMemo(() => {
    const byId = new Map(tags.map((tag) => [tag.id, tag]))
    const index = new Map<string, Tag[]>()
    for (const [path, ids] of Object.entries(taggedPaths)) {
      const list = ids.map((id) => byId.get(id)).filter((tag): tag is Tag => Boolean(tag))
      if (list.length > 0) index.set(path, list)
    }
    return index
  }, [taggedPaths, tags])
  const tagsOf = useCallback((path: string): Tag[] => tagsByPath.get(path) ?? NO_TAGS, [tagsByPath])
  const sizeIndex = sortKey === 'size' ? folderSizes : NO_SIZES
  const visibleEntries = useMemo(
    () =>
      compact
        ? sortByRecency(recents.entries)
        : sortEntries(filterEntries(search.searchResults ?? entries, search.parsedQuery, tagsOf), sortKey, sortDirection, sizeIndex, preferences.foldersFirst),
    [compact, recents.entries, search.searchResults, entries, search.parsedQuery, sortKey, sortDirection, sizeIndex, tagsOf, preferences.foldersFirst]
  )
  const selectedSet = useMemo(() => new Set(selected), [selected])
  const targetsFor = (entry?: FileEntry): FileEntry[] => {
    const available = compact ? recents.entries : (search.searchResults ?? entries)
    if (entry && !selectedSet.has(entry.path)) return [entry]
    if (selected.length) return available.filter((item) => selectedSet.has(item.path))
    return activeEntry ? [activeEntry] : []
  }
  const detailsEntry =
    visibleEntries.find((entry) => selectedSet.has(entry.path) && entry.path === activeEntry?.path) ??
    visibleEntries.find((entry) => selectedSet.has(entry.path)) ??
    null
  const copy = (mode: 'copy' | 'cut', entry?: FileEntry) => {
    const targets = targetsFor(entry)
    if (targets.length)
      clipboard.setClipboard(
        mode,
        targets.map((item) => item.path)
      )
  }
  const open = (entry: FileEntry) => {
    recordRecent({ path: entry.path, name: entry.name, kind: entry.kind })
    if (entry.kind === 'directory') navigateTo(entry.path)
    else void openPath(entry.path).catch((reason) => actions.setNotice({ title: translate('openSystem'), message: errorMessage(reason) }))
  }
  const select = (event: MouseEvent<HTMLElement>, entry: FileEntry) => {
    const additive = event.ctrlKey || event.metaKey
    setActiveEntry(entry)
    if (event.shiftKey) {
      const range = selectionRange(
        visibleEntries.map((item) => item.path),
        selectionAnchor.current,
        entry.path
      )
      setSelected(applySelectionRange(selected, range, additive))
      return
    }
    selectionAnchor.current = entry.path
    const paths = selected.includes(entry.path) ? selected.filter((item) => item !== entry.path) : [...selected, entry.path]
    setSelected(additive ? paths : [entry.path])
  }
  const openMenu = (event: MouseEvent<HTMLElement>, entry: FileEntry) => {
    event.preventDefault()
    event.stopPropagation()
    setBackgroundMenu(null)
    setActiveEntry(entry)
    if (!selected.includes(entry.path)) setSelected([entry.path])
    setMenu({ entry, anchorX: event.clientX, anchorY: event.clientY })
  }
  const openBackgroundMenu = (event: MouseEvent<HTMLElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setMenu(null)
    setBackgroundMenu({ anchorX: event.clientX, anchorY: event.clientY })
  }
  const newEntry = (kind: 'folder' | 'file') => {
    if (compact) return
    setQuery('')
    void actions.startCreate(kind)
  }
  const selectAll = () => setSelected(visibleEntries.map((entry) => entry.path))
  const clearSelection = () => {
    setSelected([])
    setActiveEntry(null)
  }
  const invertSelection = () =>
    setSelected(
      invertedSelection(
        visibleEntries.map((entry) => entry.path),
        selected
      )
    )
  const reportTool = (title: string, reason: unknown) => actions.setNotice({ title, message: errorMessage(reason) })
  const compress = async (entries: FileEntry[], format: ArchiveFormat, destination = currentPath) => {
    if (!entries.length) return
    const done = await _try.async(() => compressEntries(entries, destination, format))
    done.match({ right: () => void workspace.refresh(), left: (reason) => reportTool(translate('compress'), reason) })
  }
  const extract = async (entry: FileEntry) => {
    const done = await _try.async(() => extractEntry(entry, currentPath))
    done.match({ right: () => void workspace.refresh(), left: (reason) => reportTool(translate('extractHere'), reason) })
  }
  const compressCurrentFolder = async (format: ArchiveFormat) => {
    const target = await _try.async(() => folderArchiveTarget(currentPath))
    await target.match({
      right: ({ entry, destination }) => compress([entry], format, destination),
      left: async (reason) => reportTool(translate('compress'), reason)
    })
  }
  const tagSelection = () => {
    const targets = targetsFor()
    if (targets.length) inspection.setTagTargets(targets)
  }
  const compressSelection = () => void compress(targetsFor(), 'zip')
  const requestDelete = (entry?: FileEntry, permanent = false) => {
    const targets = targetsFor(entry)
    if (targets.length) {
      if (permanent) actions.setPermanentDeleteTargets(targets)
      else actions.setDeleteTargets(targets)
    }
  }
  const hasOverlay = Boolean(
    actions.hasDialog ||
      transfers.conflictState ||
      transfers.rehearsalState ||
      transfers.nameCorrectionState ||
      productivityOpen ||
      inspection.hasDialog ||
      menu ||
      backgroundMenu
  )
  useShortcuts({
    enabled: !hasOverlay,
    hasTargets: selected.length > 0 || Boolean(activeEntry),
    handlers: {
      focusSearch: () => {
        searchRef.current?.focus()
        searchRef.current?.select()
      },
      toggleHidden: () => setShowHidden(!showHidden),
      toggleDetailsPane: () => {
        if (detailsEntry) setDetailsPane(!detailsPane)
      },
      cycleView: () => setView(view === 'grid' ? 'list' : 'grid'),
      copy: () => copy('copy'),
      cut: () => copy('cut'),
      paste: () => void transfers.doPaste(currentPath),
      selectAll,
      invertSelection,
      clearSelection,
      tag: tagSelection,
      compress: compressSelection,
      delete: () => requestDelete(),
      deletePermanently: () => requestDelete(undefined, true),
      rename: () => {
        const entry = targetsFor()[0]
        if (entry) actions.doRename(entry)
      },
      open: (event) => {
        if (activeEntry && !(event.target as HTMLElement | null)?.closest('[role="option"]')) open(activeEntry)
      },
      preview: (event) => {
        if (activeEntry && !isActivatableTarget(event.target) && previewType(activeEntry)) inspection.setPreview(activeEntry)
      },
      properties: () => {
        const entry = targetsFor()[0]
        if (entry) inspection.setPropertiesTarget(entry)
      },
      newFolder: () => newEntry('folder'),
      newFile: () => newEntry('file')
    }
  })
  return {
    compact,
    preferences,
    workspace,
    organizer,
    clipboard,
    translate,
    selected,
    setSelected,
    view,
    setView,
    sortKey,
    setSortKey,
    sortDirection,
    setSortDirection,
    query,
    setQuery,
    search,
    detailsPane,
    detailsEntry,
    setDetailsPane,
    menu,
    setMenu,
    backgroundMenu,
    setBackgroundMenu,
    activeEntry,
    setActiveEntry,
    inspection,
    actions,
    newEntry,
    transfers,
    recents,
    setRecentsToken,
    split,
    setSplit,
    secondaryPath,
    setSecondaryPath,
    paneRevision,
    productivityOpen,
    setProductivityOpen,
    snapshotWorkspace,
    restoreWorkspace,
    folderSizes,
    searchRef,
    tagsOf,
    visibleEntries,
    targetsFor,
    copy,
    open,
    select,
    openMenu,
    openBackgroundMenu,
    requestDelete,
    selectAll,
    invertSelection,
    clearSelection,
    compressCurrentFolder,
    tagSelection,
    compressSelection,
    compress,
    extract,
    isTrash: Boolean(locations?.trash && locations.trash !== locations.home && currentPath === locations.trash),
    busy: compact ? recents.loading && recents.entries.length === 0 : workspace.loading,
    failure: compact ? null : (search.searchError ?? workspace.error)
  }
}

export type FileBrowserController = ReturnType<typeof useFileBrowser>
