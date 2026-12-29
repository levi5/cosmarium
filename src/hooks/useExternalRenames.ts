import { listen } from '@tauri-apps/api/event'
import { useEffect, useRef } from 'react'

export const FS_RENAMED_EVENT = 'cosmarium://fs-renamed'

export type RenamePair = { from: string; to: string }

export function useExternalRenames(onRenamed: (from: string, to: string) => void) {
  const latest = useRef(onRenamed)
  latest.current = onRenamed
  useEffect(() => {
    let cancelled = false
    let unlisten: (() => void) | undefined
    listen<RenamePair[]>(FS_RENAMED_EVENT, (event) => {
      for (const { from, to } of event.payload ?? []) {
        if (from && to && from !== to) latest.current(from, to)
      }
    })
      .then((off) => {
        if (cancelled) off()
        else unlisten = off
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
      unlisten?.()
    }
  }, [])
}
