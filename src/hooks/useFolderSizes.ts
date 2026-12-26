import { useEffect, useMemo, useRef, useState } from 'react'
import { FOLDER_SIZE_CACHE_LIMIT } from '../constants/files'
import { filesystem } from '../services/tauri/filesystem'
import type { FileEntry } from '../types/explorer'

export type FolderSizes = Record<string, number>
const CACHE_TTL_MS = 30_000
const REVALIDATE_SLACK_MS = 50
type FolderVersion = [path: string, modified: number | null]

export function useFolderSizes(entries: FileEntry[], enabled: boolean): FolderSizes {
  const [sizes, setSizes] = useState<FolderSizes>({})
  const cache = useRef<FolderSizes>({})
  const versions = useRef<Record<string, { modified: number | null; expires: number }>>({})
  const scanning = useRef(new Set<string>())
  const wanted = useRef(new Set<string>())
  const live = useRef({ enabled, mounted: true })
  const generation = useRef(0)
  const timer = useRef(0)
  const folders = useMemo<FolderVersion[]>(() => entries.filter((entry) => entry.kind === 'directory').map((entry) => [entry.path, entry.modified]), [entries])

  useEffect(
    () => () => {
      live.current.mounted = false
    },
    []
  )

  useEffect(() => {
    const mine = ++generation.current
    live.current.enabled = enabled
    wanted.current = new Set(folders.map(([path]) => path))
    if (!enabled) {
      cache.current = {}
      versions.current = {}
      setSizes({})
      return
    }

    const revalidateWhenStale = () => {
      if (generation.current !== mine) return
      let soonest = Number.POSITIVE_INFINITY
      for (const [path] of folders) {
        const expires = versions.current[path]?.expires
        if (expires !== undefined && expires < soonest) soonest = expires
      }
      if (!Number.isFinite(soonest)) return
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(scan, Math.max(0, soonest - Date.now()) + REVALIDATE_SLACK_MS)
    }

    function scan() {
      const now = Date.now()
      const missing = folders.filter(([path, modified]) => {
        if (scanning.current.has(path)) return false
        const version = versions.current[path]
        if (!version) return true
        return cache.current[path] === undefined || version.modified !== modified || version.expires <= now
      })
      if (missing.length === 0) {
        revalidateWhenStale()
        return
      }

      for (const [path] of missing) scanning.current.add(path)
      filesystem
        .getFolderSizes(missing.map(([path]) => path))
        .then((result) => {
          if (!live.current.mounted || !live.current.enabled) return
          const relevant = missing.filter(([path]) => wanted.current.has(path))
          if (relevant.length === 0) return
          const next: FolderSizes = { ...cache.current }
          for (const [path, modified] of relevant) {
            const stats = result[path]
            if (!stats || stats.truncated) {
              delete next[path]
              delete versions.current[path]
              continue
            }
            next[path] = stats.size
            versions.current[path] = { modified, expires: Date.now() + CACHE_TTL_MS }
          }
          const keys = Object.keys(next)
          if (keys.length > FOLDER_SIZE_CACHE_LIMIT) {
            for (const key of keys.slice(0, keys.length - FOLDER_SIZE_CACHE_LIMIT)) {
              delete next[key]
              delete versions.current[key]
            }
          }
          cache.current = next
          setSizes(next)
          revalidateWhenStale()
        })
        .catch(() => undefined)
        .finally(() => {
          for (const [path] of missing) scanning.current.delete(path)
        })
    }

    scan()
    return () => window.clearTimeout(timer.current)
  }, [folders, enabled])

  return sizes
}
