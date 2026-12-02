import { useEffect, useMemo, useRef, useState } from 'react'
import { FOLDER_SIZE_CACHE_LIMIT } from '../constants/files'
import { filesystem } from '../services/tauri/filesystem'
import type { FileEntry } from '../types/explorer'

export type FolderSizes = Record<string, number>
const CACHE_TTL_MS = 30_000
type FolderVersion = [path: string, modified: number | null]

export function useFolderSizes(entries: FileEntry[], enabled: boolean): FolderSizes {
  const [sizes, setSizes] = useState<FolderSizes>({})
  const cache = useRef<FolderSizes>({})
  const versions = useRef<Record<string, { modified: number | null; expires: number }>>({})
  // Listing refreshes replace entry objects, even when the folders have not changed.
  const folderKey = JSON.stringify(
    entries
      .filter((entry) => entry.kind === 'directory')
      .map((entry): FolderVersion => [entry.path, entry.modified])
      .sort(([left], [right]) => left.localeCompare(right))
  )
  const folders = useMemo<FolderVersion[]>(() => JSON.parse(folderKey), [folderKey])
  // Revalidate expired values on a listing refresh, without polling the disk.
  const expiredKey = JSON.stringify(folders.filter(([path]) => versions.current[path] && versions.current[path].expires <= Date.now()).map(([path]) => path))

  // biome-ignore lint/correctness/useExhaustiveDependencies: expiredKey revalidates the same paths after cache expiry
  useEffect(() => {
    if (!enabled) {
      cache.current = {}
      versions.current = {}
      setSizes({})
      return
    }
    const missing = folders.filter(([path, modified]) => {
      const version = versions.current[path]
      return cache.current[path] === undefined || version?.modified !== modified || version.expires <= Date.now()
    })
    if (missing.length === 0) return

    let cancelled = false
    filesystem
      .getFolderSizes(missing.map(([path]) => path))
      .then((result) => {
        if (cancelled) return
        const next: FolderSizes = { ...cache.current }
        for (const [path, modified] of missing) {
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
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [folders, enabled, expiredKey])

  return sizes
}
