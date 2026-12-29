import { useCallback, useEffect, useMemo, useState } from 'react'
import { isWithin } from '../../lib/entryPaths'
import { errorMessage } from '../../lib/format'
import { parseQuery } from '../../lib/search'
import { filesystem } from '../../services/tauri/filesystem'
import type { FileEntry, ParsedQuery } from '../../types/explorer'

export const SEARCH_RESULT_LIMIT = 5000

export type TagPathResolver = (groups: string[][]) => string[]

function resolvesFromTags(query: ParsedQuery): boolean {
  return Boolean(query.tagGroups?.length) && !query.content
}

export function useFileSearch(
  query: string,
  root: string,
  showHidden: boolean,
  enabled: boolean,
  directoryEntries?: FileEntry[],
  resolveTagPaths?: TagPathResolver
) {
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
  const taggedPaths = useMemo(
    () => (resolvesFromTags(parsedQuery) && resolveTagPaths ? resolveTagPaths(parsedQuery.tagGroups ?? []) : null),
    [parsedQuery, resolveTagPaths]
  )
  const taggedKey = taggedPaths?.join('\u0000') ?? ''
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
    const run = () => {
      if (taggedPaths) {
        const candidates = taggedPaths.filter((path) => isWithin(path, root)).slice(0, SEARCH_RESULT_LIMIT)
        if (candidates.length === 0) return Promise.resolve<FileEntry[]>([])
        return filesystem.entriesForPaths(candidates)
      }
      const { tagGroups: _tagGroups, ...backendQuery } = parsedQuery
      return filesystem.searchEntries({ ...backendQuery, root, limit: SEARCH_RESULT_LIMIT }, controller.signal)
    }
    const timer = window.setTimeout(() => {
      run()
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
  }, [query, root, enabled, parsedQuery, listing, revision, taggedKey])
  return { parsedQuery, searchResults, searching, searchError: error, hasQuery: Boolean(query.trim()), refresh }
}
