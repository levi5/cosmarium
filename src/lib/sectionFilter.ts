export type FilterMode = 'text' | 'glob' | 'regex'
export type SectionFilter = { mode: FilterMode; value: string }

export const FILTER_MODES: FilterMode[] = ['text', 'glob', 'regex']

export function entryName(path: string): string {
  return path.split(/[/\\]/).filter(Boolean).pop() || path
}

function globToRegex(pattern: string): RegExp {
  const source = pattern
    .split('')
    .map((character) => {
      if (character === '*') return '.*'
      if (character === '?') return '.'
      return character.replace(/[.+^${}()|[\]\\]/g, '\\$&')
    })
    .join('')
  return new RegExp(`^${source}$`, 'i')
}

export function compileFilter(filter: SectionFilter | undefined): ((path: string) => boolean) | null {
  const value = filter?.value.trim()
  if (!filter || !value) return () => true
  if (filter.mode === 'text') {
    const needle = value.toLowerCase()
    return (path) => entryName(path).toLowerCase().includes(needle)
  }
  try {
    const expression = filter.mode === 'glob' ? globToRegex(value) : new RegExp(value, 'i')
    return (path) => expression.test(entryName(path))
  } catch {
    return null
  }
}
