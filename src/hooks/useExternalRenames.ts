import { useTauriEvent } from './useTauriEvent'

export const FS_RENAMED_EVENT = 'cosmarium://fs-renamed'

export type RenamePair = { from: string; to: string }

export function useExternalRenames(onRenamed: (from: string, to: string) => void) {
  useTauriEvent<RenamePair[]>(FS_RENAMED_EVENT, (payload) => {
    for (const { from, to } of payload ?? []) {
      if (from && to && from !== to) onRenamed(from, to)
    }
  })
}
