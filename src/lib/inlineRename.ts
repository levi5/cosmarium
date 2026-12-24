export type NameIssue = 'empty' | 'invalid' | 'duplicate' | null

const INVALID_NAME = /[/\0]/

export function baseNameEnd(name: string, kind: 'directory' | 'file' = 'file'): number {
  if (kind === 'directory') return name.length
  const dot = name.lastIndexOf('.')
  return dot > 0 ? dot : name.length
}

export function nameIssue(raw: string, originalName: string, siblings: string[]): NameIssue {
  const name = raw.trim()
  if (!name) return 'empty'
  if (INVALID_NAME.test(name) || name === '.' || name === '..') return 'invalid'
  if (name !== originalName && siblings.some((sibling) => sibling !== originalName && sibling === name)) return 'duplicate'
  return null
}
