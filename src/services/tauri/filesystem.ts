import { invoke } from '@tauri-apps/api/core'
import { newOperationId } from '../../lib/id'
import type {
  ConflictResolution,
  FileEntry,
  FolderStats,
  Locations,
  PendingStartupPath,
  RecentFilters,
  SearchFilters,
  TextPreview,
  TransferScan,
  TransferSummary,
  TrashEntry,
  TrashSummary,
  UndoStep,
  Volume
} from '../../types/explorer'

export const filesystem = {
  listApplications: (path: string) => invoke<FileApplication[]>('list_applications', { path }),
  openWithApplication: (path: string, appId: string) => invoke('open_with_application', { path, appId }),
  getLocations: () => invoke<Locations>('get_locations'),
  getVolumes: () => invoke<Volume[]>('get_volumes'),
  ejectVolume: (mountPoint: string) => invoke<void>('eject_volume', { mountPoint }),
  trashCount: () => invoke<number>('trash_count'),
  listDirectory: (path: string) => invoke<FileEntry[]>('list_directory', { path }),
  getParent: (path: string) => invoke<string>('get_parent_directory', { path }),
  searchEntries: async (query: SearchFilters, signal?: AbortSignal): Promise<FileEntry[]> => {
    if (!signal) return invoke<FileEntry[]>('search_entries', { query })
    signal.throwIfAborted()
    const id = newOperationId()
    await invoke('prepare_search', { id })
    const cancel = () => {
      void invoke('cancel_search', { id }).catch(() => undefined)
    }
    signal.addEventListener('abort', cancel, { once: true })
    try {
      signal.throwIfAborted()
      return await invoke<FileEntry[]>('search_entries', { query, id })
    } finally {
      signal.removeEventListener('abort', cancel)
      cancel()
    }
  },
  recentEntries: (query: RecentFilters) => invoke<FileEntry[]>('recent_entries', { query }),
  readTextPreview: (path: string) => invoke<TextPreview>('read_text_preview', { path }),
  prepareMediaPreview: (path: string) => invoke<string>('prepare_media_preview', { path }),
  createDirectory: (path: string, name: string) => invoke<FileEntry>('create_directory', { path, name }),
  createFile: (path: string, name: string) => invoke<FileEntry>('create_file', { path, name }),
  renameEntry: (path: string, newName: string) => invoke<FileEntry>('rename_entry', { path, newName }),
  trashEntries: (paths: string[], id: string) => invoke<TrashSummary>('trash_entries', { paths, id }),
  deleteEntries: (paths: string[]) => invoke<TrashSummary>('delete_entries', { paths }),
  emptyTrash: () => invoke<number>('empty_trash'),
  trashList: () => invoke<TrashEntry[]>('trash_list'),
  restoreTrashItems: (ids: string[]) => invoke<number>('restore_trash_items', { ids }),
  recordCreated: (paths: string[]) => invoke('record_created', { paths }),
  recordRename: (from: string, to: string) => invoke('record_rename', { from, to }),
  undoLast: () => invoke<UndoStep>('undo_last'),
  scanTransfer: (sources: string[], dest: string, fixIncompatibleNames = false) =>
    invoke<TransferScan>('scan_transfer', { sources, dest, fixIncompatibleNames }),
  transferEntries: (id: string, sources: string[], dest: string, cut: boolean, resolutions: ConflictResolution[], fixIncompatibleNames = false) =>
    invoke<TransferSummary>('transfer_entries', { request: { id, sources, dest, cut, resolutions, fix_incompatible_names: fixIncompatibleNames } }),
  cancelTransfer: (id: string) => invoke('cancel_transfer', { id }),
  pauseTransfer: (id: string, paused: boolean) => invoke('pause_transfer', { id, paused }),
  openWithDefault: (path: string) => invoke('open_with_default', { path }),
  takeStartupPath: () => invoke<PendingStartupPath | null>('take_startup_path'),
  getFolderStats: (path: string) => invoke<FolderStats>('get_folder_stats', { path }),
  getFolderSizes: (paths: string[]) => invoke<Record<string, FolderStats>>('get_folder_sizes', { paths }),
  entriesForPaths: (paths: string[]) => invoke<FileEntry[]>('entries_for_paths', { paths }),
  missingPaths: (paths: string[]) => invoke<string[]>('missing_paths', { paths }),
  readThumbnail: (key: string) => invoke<string | null>('read_thumbnail', { key }),
  writeThumbnail: (key: string, data: string) => invoke<void>('write_thumbnail', { key, data }),
  watchDirectory: (path: string) => invoke('watch_directory', { path }),
  unwatchDirectory: (path: string) => invoke('unwatch_directory', { path })
}

export type FileApplication = { id: string; name: string; isDefault: boolean }
