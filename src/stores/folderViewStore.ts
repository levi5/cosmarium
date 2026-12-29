import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ViewMode } from '../constants/view'
import type { SortDirection, SortKey } from '../types/explorer'

export type FolderView = { view?: ViewMode; sortKey?: SortKey; sortDirection?: SortDirection }

export const FOLDER_VIEW_LIMIT = 300

export type ResolvedFolderView = { view: ViewMode; sortKey: SortKey; sortDirection: SortDirection }

export function effectiveFolderView(defaults: ResolvedFolderView, folderView?: FolderView): ResolvedFolderView {
  return {
    view: folderView?.view ?? defaults.view,
    sortKey: folderView?.sortKey ?? defaults.sortKey,
    sortDirection: folderView?.sortDirection ?? defaults.sortDirection
  }
}

type FolderViewState = {
  folders: Record<string, FolderView>
  order: string[]
  remember: (path: string, patch: FolderView) => void
  forget: (path: string) => void
  forgetAll: () => void
}

export function rememberFolder(
  state: { folders: Record<string, FolderView>; order: string[] },
  path: string,
  patch: FolderView
): { folders: Record<string, FolderView>; order: string[] } {
  if (!path) return state
  const folders = { ...state.folders, [path]: { ...state.folders[path], ...patch } }
  const order = [...state.order.filter((item) => item !== path), path]
  while (order.length > FOLDER_VIEW_LIMIT) {
    const dropped = order.shift()
    if (dropped) delete folders[dropped]
  }
  return { folders, order }
}

export function forgetFolder(
  state: { folders: Record<string, FolderView>; order: string[] },
  path: string
): { folders: Record<string, FolderView>; order: string[] } {
  if (!(path in state.folders)) return state
  const folders = { ...state.folders }
  delete folders[path]
  return { folders, order: state.order.filter((item) => item !== path) }
}

export const useFolderViewStore = create<FolderViewState>()(
  persist(
    (set) => ({
      folders: {},
      order: [],
      remember: (path, patch) => set((state) => rememberFolder(state, path, patch)),
      forget: (path) => set((state) => forgetFolder(state, path)),
      forgetAll: () => set({ folders: {}, order: [] })
    }),
    {
      name: 'cosmarium.folder-views',
      partialize: (state) => ({ folders: state.folders, order: state.order })
    }
  )
)
