import type { FileEntry, ParsedQuery, SortDirection, SortKey } from '../types/explorer'
import { foldText } from './format'

type EntryPredicate = (entry: FileEntry) => boolean
export type TagLookup = (path: string) => readonly { name: string }[]
type EntryKind = ParsedQuery['kind']
type SpecificKind = Exclude<EntryKind, 'all'>

const KIND_DIRECTORY = 'directory'
const KIND_FILE = 'file'
const MAX_DEPTH_LIMIT = 32

const SIZE_FACTORS: Record<string, number> = { b: 1, kb: 1024, mb: 1024 ** 2, gb: 1024 ** 3, tb: 1024 ** 4 }

const KIND_MATCHERS: Record<SpecificKind, EntryPredicate> = {
  file: (entry) => entry.kind === KIND_FILE,
  folder: (entry) => entry.kind === KIND_DIRECTORY
}

function emptyQuery(showHidden: boolean): ParsedQuery {
  return { text: '', kind: 'all', extensions: [], minSize: 0, maxDepth: 8, includeHidden: showHidden }
}

function resolveKind(value: string): SpecificKind | null {
  const normalized = value.toLowerCase()
  if (normalized.startsWith(KIND_FILE)) return 'file'
  if (normalized.startsWith('fold') || normalized.startsWith('dir')) return 'folder'
  return null
}

function parseExtensions(value: string): string[] {
  return value
    .split(',')
    .map((extension) => extension.trim().replace(/^\./, '').toLowerCase())
    .filter(Boolean)
}

function parseSize(value: string): number | null {
  const match = value.trim().match(/^>?(\d+(?:\.\d+)?)\s*(b|kb|mb|gb|tb)?$/i)
  if (!match) return null
  const amount = Number.parseFloat(match[1])
  if (!Number.isFinite(amount)) return null
  const unit = (match[2] || 'b').toLowerCase()
  return Math.round(amount * (SIZE_FACTORS[unit] ?? 1))
}

function parseDepth(value: string): number | null {
  const depth = Number.parseInt(value, 10)
  return Number.isFinite(depth) ? Math.max(0, Math.min(MAX_DEPTH_LIMIT, depth)) : null
}

function parseHiddenFlag(value: string): boolean {
  const normalized = value.toLowerCase()
  return normalized !== 'false' && normalized !== '0'
}

function parseTagNames(value: string): string[] {
  return [...new Set(value.split(',').map((name) => foldText(name.trim())))].filter(Boolean)
}

function applyFilterToken(result: ParsedQuery, key: string, value: string): boolean {
  if (key === 'tag' || key === 'tags') {
    const names = parseTagNames(value)
    if (names.length === 0) return false
    result.tagGroups = [...(result.tagGroups ?? []), names]
    return true
  }
  if (key === 'content') {
    result.content = value
    return Boolean(value)
  }
  if (key === 'before' || key === 'after') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
    const timestamp = Date.parse(`${value}T00:00:00Z`) / 1000
    if (!Number.isFinite(timestamp) || new Date(timestamp * 1000).toISOString().slice(0, 10) !== value) return false
    if (key === 'before') result.modifiedBefore = timestamp + 86400 - 1
    else result.modifiedAfter = timestamp
    return true
  }
  if (key === 'maxsize') {
    const size = parseSize(value)
    if (size === null) return false
    result.maxSize = size
    return true
  }
  if (key === 'type' || key === 'kind') {
    const kind = resolveKind(value)
    if (!kind) return false
    result.kind = kind
    return true
  }
  if (key === 'ext' || key === 'extension') {
    const extensions = parseExtensions(value)
    if (extensions.length === 0) return false
    result.extensions.push(...extensions)
    return true
  }
  if (key === 'size') {
    const bytes = parseSize(value)
    if (bytes === null) return false
    result.minSize = bytes
    return true
  }
  if (key === 'depth') {
    const depth = parseDepth(value)
    if (depth === null) return false
    result.maxDepth = depth
    return true
  }
  if (key === 'hidden') {
    result.includeHidden = parseHiddenFlag(value)
    return true
  }
  return false
}

function unquote(value: string): string {
  return value.length > 1 && value.startsWith('"') && value.endsWith('"') ? value.slice(1, -1) : value
}

export function parseQuery(input: string, showHidden = false): ParsedQuery {
  const result = emptyQuery(showHidden)
  const free: string[] = []

  for (const token of input.match(/(?:[^\s"]|"[^"]*")+/g) ?? []) {
    const separator = token.indexOf(':')
    const isFilter = separator > 0 && !token.startsWith('"')
    const key = isFilter ? token.slice(0, separator).toLowerCase() : ''
    const value = isFilter ? unquote(token.slice(separator + 1)) : ''
    if (isFilter && applyFilterToken(result, key, value)) continue
    free.push(unquote(token))
  }

  result.text = free.join(' ').trim()
  return result
}

function lowercaseExtension(name: string): string {
  const index = name.lastIndexOf('.')
  return index > 0 ? name.slice(index + 1).toLowerCase() : ''
}

function tagPredicate(groups: string[][], tagsOf: TagLookup): EntryPredicate {
  return (entry) => {
    const names = tagsOf(entry.path).map((tag) => foldText(tag.name))
    return groups.every((group) => group.some((wanted) => names.includes(wanted)))
  }
}

function buildPredicates(query: ParsedQuery, tagsOf?: TagLookup): EntryPredicate[] {
  const needle = query.text.toLowerCase()
  const predicates: EntryPredicate[] = []

  if (query.tagGroups?.length) predicates.push(tagsOf ? tagPredicate(query.tagGroups, tagsOf) : () => false)
  if (!query.includeHidden) predicates.push((entry) => !entry.hidden)
  if (query.kind !== 'all') predicates.push(KIND_MATCHERS[query.kind])
  if (query.extensions.length > 0) {
    const allowed = query.extensions
    predicates.push((entry) => allowed.includes(lowercaseExtension(entry.name)))
  }
  if (query.minSize > 0) predicates.push((entry) => entry.kind !== KIND_FILE || entry.size >= query.minSize)
  const { maxSize, modifiedAfter, modifiedBefore } = query
  if (maxSize !== undefined) predicates.push((entry) => entry.kind !== KIND_FILE || entry.size <= maxSize)
  if (modifiedAfter !== undefined) predicates.push((entry) => (entry.modified ?? 0) >= modifiedAfter)
  if (modifiedBefore !== undefined) predicates.push((entry) => (entry.modified ?? 0) <= modifiedBefore)
  if (needle) predicates.push((entry) => entry.name.toLowerCase().includes(needle))

  return predicates
}

export function matchingTagPaths(groups: string[][], taggedPaths: Record<string, string[]>, nameOf: (tagId: string) => string | undefined): string[] {
  if (groups.length === 0) return []
  const matches: string[] = []
  for (const [path, ids] of Object.entries(taggedPaths)) {
    const names = ids.map((id) => foldText(nameOf(id) ?? ''))
    if (groups.every((group) => group.some((wanted) => names.includes(wanted)))) matches.push(path)
  }
  return matches.sort((left, right) => left.localeCompare(right))
}

export function filterEntries(entries: FileEntry[], query: ParsedQuery, tagsOf?: TagLookup): FileEntry[] {
  const predicates = buildPredicates(query, tagsOf)
  return entries.filter((entry) => predicates.every((matches) => matches(entry)))
}

export function recencyOf(entry: FileEntry): number {
  return Math.max(entry.accessed ?? 0, entry.modified ?? 0)
}

function byName(left: FileEntry, right: FileEntry): number {
  return left.name.localeCompare(right.name, undefined, { numeric: true, sensitivity: 'base' })
}

function compareEntries(left: FileEntry, right: FileEntry, key: SortKey, folderSizes: Readonly<Record<string, number>>): number {
  switch (key) {
    case 'size':
      return (
        (left.kind === KIND_DIRECTORY ? (folderSizes[left.path] ?? -1) : left.size) -
          (right.kind === KIND_DIRECTORY ? (folderSizes[right.path] ?? -1) : right.size) || byName(left, right)
      )
    case 'modified':
      return (left.modified ?? 0) - (right.modified ?? 0) || byName(left, right)
    case 'created':
      return (left.created ?? 0) - (right.created ?? 0) || byName(left, right)
    case 'accessed':
      return recencyOf(left) - recencyOf(right) || byName(left, right)
    case 'type':
      return lowercaseExtension(left.name).localeCompare(lowercaseExtension(right.name)) || byName(left, right)
    default:
      return byName(left, right)
  }
}

function directoryRank(entry: FileEntry): number {
  return entry.kind === KIND_DIRECTORY ? 0 : 1
}

export function sortEntries(
  entries: FileEntry[],
  key: SortKey,
  direction: SortDirection,
  folderSizes: Readonly<Record<string, number>> = {},
  foldersFirst = true
): FileEntry[] {
  const sign = direction === 'asc' ? 1 : -1
  return [...entries].sort((left, right) => {
    const folderOrder = foldersFirst ? directoryRank(left) - directoryRank(right) : 0
    return folderOrder !== 0 ? folderOrder : compareEntries(left, right, key, folderSizes) * sign
  })
}

export function sortByRecency(entries: FileEntry[]): FileEntry[] {
  return [...entries].sort((left, right) => recencyOf(right) - recencyOf(left) || byName(left, right))
}
