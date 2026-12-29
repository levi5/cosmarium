import { useCallback, useEffect, useMemo, useState } from 'react'
import { errorMessage } from '../../lib/format'
import { parseQuery } from '../../lib/search'
import { filesystem } from '../../services/tauri/filesystem'
import type { FileEntry } from '../../types/explorer'

export function useFileSearch(query: string, root: string, showHidden: boolean, enabled: boolean, directoryEntries?: FileEntry[]) {
  const parsedQuery = useMemo(() => parseQuery(query, showHidden), [query, showHidden])
  const [searchResults, setResults] = useState<FileEntry[] | null>(null)
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [revision, setRevision] = useState(0)
  const refresh = useCallback(() => setRevision((value) => value + 1), [])
  const listing = useMemo(() => {
    if (!directoryEntries) return 0
    let hash = directoryEntries.length
    for (const entry of directoryEntries) hash = (hash * 31 + entry.name.length + (entry.modified ?? 0)) % 2_147_483_647
    return hash
  }, [directoryEntries])
  // biome-ignore lint/correctness/useExhaustiveDependencies: listing changes and explicit refresh must rerun searches even when the rules are unchanged
  useEffect(() => {
    if (!query.trim() || !root || !enabled) {
      setResults(null)
      setSearching(false)
      setError(null)
      return
    }
    let cancelled = false
    const controller = new AbortController()
    setSearching(true)
    setResults(null)
    setError(null)
    const timer = window.setTimeout(() => {
      const { tagGroups: _tagGroups, ...backendQuery } = parsedQuery
      filesystem
        .searchEntries({ ...backendQuery, root, limit: 5000 }, controller.signal)
        .then(
          (results) => {
            if (!cancelled) setResults(results)
          },
          (reason) => {
            if (!cancelled) {
              setResults([])
              setError(errorMessage(reason))
            }
          }
        )
        .finally(() => {
          if (!cancelled) setSearching(false)
        })
    }, 250)
    return () => {
      cancelled = true
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [query, root, enabled, parsedQuery, listing, revision])
  return { parsedQuery, searchResults, searching, searchError: error, hasQuery: Boolean(query.trim()), refresh }
}
