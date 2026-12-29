import { _try } from 'funcio'
import { useState } from 'react'
import { useFileWorkspace } from '../../lib/files'
import { errorMessage, joinPath } from '../../lib/format'
import { createTranslator } from '../../lib/i18n'
import { newOperationId } from '../../lib/id'
import { uniqueName } from '../../lib/newEntryName'
import { useOrganizer } from '../../lib/organizer'
import { usePreferences } from '../../lib/preferences'
import { filesystem } from '../../services/tauri/filesystem'
import { useClipboardStore } from '../../stores/clipboardStore'
import { useSelectionStore } from '../../stores/selectionStore'
import type { FileEntry } from '../../types/explorer'
import { useTask } from '../FileTools/useTask'

const NEW_FILE_EXTENSION = '.txt'

type ActionWorkspace = Pick<
  ReturnType<typeof useFileWorkspace>,
  'currentPath' | 'entries' | 'refresh' | 'createFolder' | 'createFile' | 'removeEntries' | 'replaceEntry'
>

export function useEntryActions(workspace?: ActionWorkspace, select?: (paths: string[]) => void) {
  const primaryWorkspace = useFileWorkspace()
  const { currentPath, entries, refresh, createFolder, createFile, removeEntries, replaceEntry } = workspace ?? primaryWorkspace
  const { relocateEntry, archiveEntries } = useOrganizer()
  const { language } = usePreferences()
  const translate = createTranslator(language)
  const selectPrimary = useSelectionStore((state) => state.setSelected)
  const setSelected = select ?? selectPrimary
  const clearClipboard = useClipboardStore((state) => state.clear)
  const [renameTarget, setRenameTarget] = useState<FileEntry | null>(null)
  const [renameDraft, setRenameDraft] = useState('')
  const [renameError, setRenameError] = useState<string | null>(null)
  const [deleteTargets, setDeleteTargets] = useState<FileEntry[] | null>(null)
  const [permanentDeleteTargets, setPermanentDeleteTargets] = useState<FileEntry[] | null>(null)
  const [emptyTrashOpen, setEmptyTrashOpen] = useState(false)
  const [notice, setNotice] = useState<{ title: string; message: string } | null>(null)
  const { busy, run } = useTask()
  const doRename = (entry: FileEntry) => {
    setRenameError(null)
    setRenameDraft(entry.name)
    setRenameTarget(entry)
  }
  const cancelRename = () => {
    setRenameTarget(null)
    setRenameDraft('')
    setRenameError(null)
  }
  const editRename = (value: string) => {
    setRenameDraft(value)
    if (renameError) setRenameError(null)
  }
  const handleRename = (name: string) =>
    run(async () => {
      if (!renameTarget) return
      const previousPath = renameTarget.path
      const result = await _try.async(() => filesystem.renameEntry(previousPath, name))
      await result.match({
        right: async (entry) => {
          relocateEntry(previousPath, entry.path)
          replaceEntry(previousPath, entry)
          setRenameTarget(null)
          setRenameDraft('')
          setSelected([entry.path])
          setRenameError(null)
          const undo = await _try.async(() => filesystem.recordRename(previousPath, entry.path))
          undo.match({
            right: () => {},
            left: (reason) => setNotice({ title: translate('undoTitle'), message: `${translate('renameUndoFailed')}\n${errorMessage(reason)}` })
          })
        },
        left: async (reason) => {
          setRenameError(errorMessage(reason))
          await refresh()
        }
      })
    })
  const handleDelete = (permanent = false) =>
    run(async () => {
      const targets = permanent ? permanentDeleteTargets : deleteTargets
      if (!targets) return
      const paths = targets.map((entry) => entry.path)
      if (permanent) setPermanentDeleteTargets(null)
      else setDeleteTargets(null)
      const result = await _try.async(async () => {
        const summary = permanent ? await filesystem.deleteEntries(paths) : await filesystem.trashEntries(paths, newOperationId())
        archiveEntries(summary.removed)
        removeEntries(summary.removed)
        if (summary.errors.length) setNotice({ title: translate('deleteTitle'), message: summary.errors.join('\n') })
        await refresh()
      })
      await result.match({
        right: async () => {},
        left: async (reason) => {
          setNotice({ title: translate('deleteTitle'), message: errorMessage(reason) })
          await refresh()
        }
      })
      setSelected([])
      clearClipboard()
    })
  const handleEmptyTrash = () =>
    run(async () => {
      setEmptyTrashOpen(false)
      const result = await _try.async(async () => {
        await filesystem.emptyTrash()
        setSelected([])
      })
      result.match({
        right: () => {},
        left: (reason) => setNotice({ title: translate('emptyTrashTitle'), message: errorMessage(reason) })
      })
      await refresh()
    })
  const startCreate = async (kind: 'folder' | 'file') => {
    const created: { entry: FileEntry | null } = { entry: null }
    await run(async () => {
      const name =
        kind === 'folder'
          ? uniqueName(
              translate('newFolder'),
              entries.map((entry) => entry.name)
            )
          : uniqueName(
              translate('newFile'),
              entries.map((entry) => entry.name),
              NEW_FILE_EXTENSION
            )
      const result = await _try.async(async () => {
        const entry = kind === 'folder' ? await createFolder(name) : await createFile(name)
        await filesystem.recordCreated([joinPath(currentPath, name)])
        return entry
      })
      result.match({
        right: (entry) => {
          created.entry = entry ?? null
        },
        left: (reason) => setNotice({ title: translate(kind === 'folder' ? 'newFolder' : 'newFile'), message: errorMessage(reason) })
      })
    })
    if (!created.entry) return
    setSelected([created.entry.path])
    doRename(created.entry)
  }
  return {
    renameTarget,
    setRenameTarget,
    renameDraft,
    editRename,
    cancelRename,
    renameError,
    deleteTargets,
    setDeleteTargets,
    permanentDeleteTargets,
    setPermanentDeleteTargets,
    emptyTrashOpen,
    setEmptyTrashOpen,
    notice,
    setNotice,
    deleting: busy,
    doRename,
    handleRename,
    handleDelete,
    handleEmptyTrash,
    startCreate,
    entryCount: entries.length,
    hasDialog: Boolean(busy || renameTarget || deleteTargets || permanentDeleteTargets || emptyTrashOpen || notice)
  }
}

export type EntryActions = ReturnType<typeof useEntryActions>
