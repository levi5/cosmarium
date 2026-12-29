import { listen } from '@tauri-apps/api/event'
import { _try } from 'funcio'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import type { ViewMode } from '../../constants/view'
import { useFolderSizes } from '../../hooks/useFolderSizes'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { dispatchShortcut } from '../../hooks/useShortcuts'
import { fileRows } from '../../lib/fileRows'
import { errorMessage, previewType } from '../../lib/format'
import { createTranslator } from '../../lib/i18n'
import { openPath } from '../../lib/openEntry'
import { useOrganizer } from '../../lib/organizer'
import { usePreferences } from '../../lib/preferences'
import { sortEntries } from '../../lib/search'
import { applySelectionRange, selectionRange } from '../../lib/selection'
import { isActivatableTarget } from '../../lib/shortcuts'
import { filesystem } from '../../services/tauri/filesystem'
import { refreshFileClipboard, useClipboardStore } from '../../stores/clipboardStore'
import { useShortcutStore } from '../../stores/shortcutStore'
import type { FileEntry, SortDirection, SortKey, TransferProgress } from '../../types/explorer'
import { Icon } from '../base/Icon'
import { IconButton } from '../base/IconButton'
import { DetailsPane } from '../DetailsPane'
import { EntryDialogs } from '../EntryDialogs'
import { InspectionDialogs } from '../EntryDialogs/InspectionDialogs'
import { inlineRenameState } from '../EntryDialogs/inlineRename'
import { useEntryActions } from '../EntryDialogs/useEntryActions'
import { useInspection } from '../EntryDialogs/useInspection'
import { FileTable } from '../FileBrowser/FileTable'
import type { ArchiveRequest } from '../FileBrowser/useFileBrowser'
import { toolMessages } from '../FileTools/messages'

const ArchiveDialog = lazy(() => import('../FileTools/ArchiveDialog').then((module) => ({ default: module.ArchiveDialog })))
import { PaneMenus } from './PaneMenus'
import { PaneToolbar } from './PaneToolbar'
import { useDirectoryPane } from './useDirectoryPane'
import { usePaneSelection } from './usePaneSelection'
import './styles.css'

type Props = {
  view?: ViewMode
  sortKey?: SortKey
  sortDirection?: SortDirection
  initialPath: string
  onPathChange?: (path: string) => void
  primaryPath: string
  primarySources: string[]
  onChanged: () => void
  onTransfer: (sources: string[], dest: string, cut: boolean) => Promise<void>
}

export function SecondaryPane({
  initialPath,
  onPathChange,
  primaryPath,
  primarySources,
  onChanged,
  onTransfer,
  view: primaryView = 'list',
  sortKey = 'name',
  sortDirection = 'asc'
}: Props) {
  const directory = useDirectoryPane(initialPath)
  const { path, navigate, entries, loading, error, watchError, refresh } = directory
  useEffect(() => {
    onPathChange?.(path)
  }, [path, onPathChange])
  const { language, iconSize, showHidden, showSize, setShowHidden } = usePreferences()
  const organizer = useOrganizer()
  const [viewOverride, setView] = useState<ViewMode | null>(null)
  const view = viewOverride ?? primaryView
  const [detailsPane, setDetailsPane] = useState(false)
  const folderSizes = useFolderSizes(entries, showSize)
  const visibleEntries = useMemo(
    () =>
      sortEntries(
        entries.filter((entry) => showHidden || !entry.hidden),
        sortKey,
        sortDirection,
        folderSizes
      ),
    [entries, showHidden, sortKey, sortDirection, folderSizes]
  )
  const t = createTranslator(language)
  const labels = toolMessages(language)
  const stacked = useMediaQuery('(max-width: 900px)')
  const overrides = useShortcutStore((state) => state.overrides)
  const { selected, setSelected, active, setActive } = usePaneSelection(visibleEntries)
  const selectedSet = useMemo(() => new Set(selected), [selected])
  const selectionAnchor = useRef<string | null>(null)
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset the shift anchor when the directory changes
  useEffect(() => {
    selectionAnchor.current = null
  }, [path])
  const actions = useEntryActions(directory, setSelected)
  const inspection = useInspection()
  const [menu, setMenu] = useState<{ entry: FileEntry; anchorX: number; anchorY: number } | null>(null)
  const [backgroundMenu, setBackgroundMenu] = useState<{ anchorX: number; anchorY: number } | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const clipboard = useClipboardStore()
  useEffect(() => {
    if (menu && !visibleEntries.some((entry) => entry.path === menu.entry.path)) setMenu(null)
  }, [menu, visibleEntries])
  useEffect(() => {
    let alive = true
    let unlisten: (() => void) | undefined
    listen<TransferProgress>('cosmarium://transfer-progress', ({ payload }) => {
      if (alive && payload.finished) void refresh()
    })
      .then((off) => {
        if (alive) unlisten = off
        else off()
      })
      .catch((reason) => {
        if (alive) setFailure(errorMessage(reason))
      })
    return () => {
      alive = false
      unlisten?.()
    }
  }, [refresh])
  const go = (next: string) => {
    navigate(next)
    setSelected([])
    setActive(null)
    setMenu(null)
    setBackgroundMenu(null)
    setFailure(null)
  }
  const open = (entry: FileEntry) => {
    if (entry.kind === 'directory') go(entry.path)
    else void openPath(entry.path).catch((reason) => setFailure(errorMessage(reason)))
  }
  const transfer = async (sources: string[], dest: string, cut: boolean) => {
    if (busy || !sources.length) return
    setBusy(true)
    setFailure(null)
    const result = await _try.async(async () => {
      await onTransfer(sources, dest, cut)
      setSelected([])
      await refresh()
      onChanged()
    })
    result.match({ right: () => {}, left: (reason) => setFailure(errorMessage(reason)) })
    setBusy(false)
  }
  const tagsOf = (entryPath: string) => organizer.tags.filter((tag) => organizer.taggedPaths[entryPath]?.includes(tag.id))
  const activeEntry = visibleEntries.find((entry) => entry.path === active) ?? null
  const detailsEntry =
    visibleEntries.find((entry) => selectedSet.has(entry.path) && entry.path === active) ?? visibleEntries.find((entry) => selectedSet.has(entry.path)) ?? null
  const targets = (entry?: FileEntry) =>
    entry && !selectedSet.has(entry.path) ? [entry] : visibleEntries.filter((item) => selectedSet.has(item.path) || (!selected.length && item.path === active))
  const copy = (mode: 'copy' | 'cut', entry?: FileEntry) => {
    const paths = targets(entry).map((item) => item.path)
    if (paths.length) clipboard.setClipboard(mode, paths)
  }
  const paste = async (dest: string) => {
    const clipboard = await refreshFileClipboard()
    await transfer(clipboard.paths, dest, clipboard.mode === 'cut')
  }
  const [archiveRequest, setArchiveRequest] = useState<ArchiveRequest | null>(null)
  const hasOverlay = actions.hasDialog || inspection.hasDialog || menu || backgroundMenu || archiveRequest
  const transferActions = [
    { icon: 'copy', direction: 'arrow', label: stacked ? labels.copyDown : labels.copyRight, sources: primarySources, dest: path, cut: false },
    { icon: 'cut', direction: 'arrow', label: stacked ? labels.moveDown : labels.moveRight, sources: primarySources, dest: path, cut: true },
    { icon: 'copy', direction: 'back', label: stacked ? labels.copyUp : labels.copyLeft, sources: selected, dest: primaryPath, cut: false },
    { icon: 'cut', direction: 'back', label: stacked ? labels.moveUp : labels.moveLeft, sources: selected, dest: primaryPath, cut: true }
  ] as const
  return (
    <section
      className="secondary-pane is-drop-surface"
      data-native-drop-path={path}
      aria-label={labels.split}
      onKeyDown={(event) => {
        if ((menu || backgroundMenu) && ['ArrowDown', 'ArrowUp', 'Home', 'End', 'Escape', 'Tab'].includes(event.key)) return
        event.stopPropagation()
        dispatchShortcut(
          event.nativeEvent,
          {
            enabled: !hasOverlay,
            hasTargets: targets().length > 0,
            handlers: {
              copy: () => copy('copy'),
              cut: () => copy('cut'),
              paste: () => void paste(path),
              selectAll: () => setSelected(visibleEntries.map((entry) => entry.path)),
              rename: () => {
                const entry = targets()[0]
                if (entry) actions.doRename(entry)
              },
              delete: () => actions.setDeleteTargets(targets()),
              deletePermanently: () => actions.setPermanentDeleteTargets(targets()),
              newFolder: () => void actions.startCreate('folder'),
              newFile: () => void actions.startCreate('file'),
              refresh: () => void refresh(),
              goUp: () =>
                void filesystem
                  .getParent(path)
                  .then(go)
                  .catch((reason) => setFailure(errorMessage(reason))),
              toggleHidden: () => setShowHidden(!showHidden),
              toggleDetailsPane: () => {
                if (detailsEntry) setDetailsPane(!detailsPane)
              },
              cycleView: () => setView(view === 'grid' ? 'list' : 'grid'),
              properties: () => {
                const entry = targets()[0]
                if (entry) inspection.setPropertiesTarget(entry)
              },
              open: (keyEvent) => {
                if (activeEntry && !(keyEvent.target as HTMLElement | null)?.closest('[role="option"]')) open(activeEntry)
              },
              preview: (keyEvent) => {
                if (activeEntry && !isActivatableTarget(keyEvent.target) && previewType(activeEntry)) inspection.setPreview(activeEntry)
              }
            }
          },
          overrides
        )
      }}
    >
      <div className="pane-transfer-rail" role="toolbar" aria-label={labels.split} aria-orientation={stacked ? 'horizontal' : 'vertical'}>
        {transferActions.map((action, index) => (
          <div key={action.label}>
            {index === 2 && <span className="pane-transfer-rail__divider" />}
            <IconButton
              icon={action.icon}
              label={action.label}
              className="pane-transfer-action"
              disabled={busy || !action.sources.length || path === primaryPath}
              onClick={() => void transfer([...action.sources], action.dest, action.cut)}
            >
              <span className="pane-transfer-action__direction">
                <Icon name={action.direction} size={10} />
              </span>
            </IconButton>
          </div>
        ))}
      </div>
      <div className="workspace-pane">
        <PaneToolbar
          path={path}
          language={language}
          onNavigate={go}
          onUp={() =>
            void filesystem
              .getParent(path)
              .then(go)
              .catch((reason) => setFailure(errorMessage(reason)))
          }
          onRefresh={() => void refresh()}
        />
        <div className="browser-body workspace-pane__content">
          <section
            className="secondary-pane__listing"
            aria-label={path}
            onContextMenu={(event) => {
              event.preventDefault()
              event.stopPropagation()
              setMenu(null)
              setBackgroundMenu({ anchorX: event.clientX, anchorY: event.clientY })
            }}
          >
            {(error || failure) && <p role="alert">{error ?? failure}</p>}
            {watchError && (
              <p role="status">
                {watchError} — {t('refresh')}
              </p>
            )}
            {loading ? (
              <p role="status">{t('loading')}</p>
            ) : (
              <FileTable
                rows={fileRows(visibleEntries, selected, active, tagsOf)}
                currentPath={path}
                selectedPaths={selected}
                activePath={active}
                rename={inlineRenameState(actions, language)}
                view={view}
                iconSize={iconSize}
                language={language}
                labels={{
                  name: t('name'),
                  modified: t('modified'),
                  accessed: t('accessedField'),
                  type: t('type'),
                  size: t('size'),
                  file: t('file'),
                  fileType: t('fileType')
                }}
                folderLabel={t('folder')}
                showSize={showSize}
                folderSizes={folderSizes}
                onSelect={(event, entry) => {
                  const additive = event.ctrlKey || event.metaKey
                  setActive(entry.path)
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
                  setSelected(
                    additive ? (selected.includes(entry.path) ? selected.filter((item) => item !== entry.path) : [...selected, entry.path]) : [entry.path]
                  )
                }}
                onSelectPaths={setSelected}
                onFocusEntry={(entry) => setActive(entry.path)}
                onOpen={open}
                onContextMenu={(event, entry) => {
                  event.preventDefault()
                  event.stopPropagation()
                  setActive(entry.path)
                  if (!selected.includes(entry.path)) setSelected([entry.path])
                  setBackgroundMenu(null)
                  setMenu({ entry, anchorX: event.clientX, anchorY: event.clientY })
                }}
                onBackgroundMenu={(event) => {
                  event.preventDefault()
                  event.stopPropagation()
                  setMenu(null)
                  setBackgroundMenu({ anchorX: event.clientX, anchorY: event.clientY })
                }}
                onUnassign={(entry, tagId) => organizer.unassignTag(entry.path, tagId)}
                onDrop={(sources, dest, cut) => void transfer(sources, dest, cut)}
              />
            )}
          </section>
          {detailsPane && detailsEntry && (
            <DetailsPane
              entry={detailsEntry}
              folderSizes={folderSizes}
              tags={tagsOf(detailsEntry.path)}
              language={language}
              folderLabel={t('folder')}
              fileLabel={t('file')}
              fileTypeLabel={t('fileType')}
              onUnassign={(entry, tagId) => organizer.unassignTag(entry.path, tagId)}
              onClose={() => setDetailsPane(false)}
            />
          )}
        </div>
      </div>
      <PaneMenus
        menu={menu}
        backgroundMenu={backgroundMenu}
        onClose={() => {
          setMenu(null)
          setBackgroundMenu(null)
        }}
        path={path}
        language={language}
        view={view}
        setView={setView}
        detailsPane={detailsPane}
        canShowDetailsPane={Boolean(detailsEntry)}
        onToggleDetailsPane={() => setDetailsPane(!detailsPane)}
        showHidden={showHidden}
        onToggleHidden={() => setShowHidden(!showHidden)}
        actions={actions}
        inspection={inspection}
        onOpen={open}
        onCopy={copy}
        onTrash={(entry) => actions.setDeleteTargets(targets(entry))}
        targetsFor={targets}
        onArchive={setArchiveRequest}
        onDelete={(entry) => actions.setPermanentDeleteTargets(targets(entry))}
        onPaste={(dest) => void paste(dest)}
        canPaste={clipboard.paths.length > 0 && !busy}
        onRefresh={() => void refresh()}
        onError={(reason) => setFailure(errorMessage(reason))}
      />
      {archiveRequest && archiveRequest.entries.length > 0 && (
        <Suspense fallback={null}>
          <ArchiveDialog
            mode={archiveRequest.mode}
            entries={archiveRequest.entries}
            initialFormat={archiveRequest.format}
            destination={path}
            labels={toolMessages(language)}
            onClose={() => setArchiveRequest(null)}
            onComplete={() => void refresh()}
          />
        </Suspense>
      )}
      <EntryDialogs actions={actions} language={language} />
      <InspectionDialogs inspection={inspection} language={language} />
    </section>
  )
}
