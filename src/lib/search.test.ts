import { describe, expect, it } from 'vitest'
import type { FileEntry } from '../types/explorer'
import { filterEntries, matchingTagPaths, parseQuery, sortEntries } from './search'

const entry = (name: string, size: number, modified = 100, kind: FileEntry['kind'] = 'file'): FileEntry => ({
  name,
  path: `/tmp/${name}`,
  kind,
  size,
  modified,
  accessed: null,
  hidden: name.startsWith('.')
})

describe('search queries', () => {
  it('parses size, date, kind, extension and content filters', () => {
    expect(parseQuery('report ext:pdf maxsize:10mb size:1kb after:2026-01-01 before:2026-12-31 content:hello type:file')).toMatchObject({
      text: 'report',
      extensions: ['pdf'],
      minSize: 1024,
      maxSize: 10485760,
      content: 'hello',
      kind: 'file',
      modifiedAfter: 1767225600,
      modifiedBefore: 1798761599
    })
  })
  it('keeps invalid filters as text instead of silently dropping them', () => {
    expect(parseQuery('before:2026-02-31 maxsize:nope strange:value').text).toBe('before:2026-02-31 maxsize:nope strange:value')
  })
  it('filters hidden entries and size bounds', () => {
    const entries = [entry('small.txt', 10), entry('large.txt', 1000), entry('.secret.txt', 100)]
    expect(filterEntries(entries, parseQuery('size:50 maxsize:500'))).toEqual([])
    expect(filterEntries(entries, parseQuery('size:50 maxsize:500 hidden:true'))).toEqual([entries[2]])
  })
  it('parses tag filters, folding accents and case', () => {
    expect(parseQuery('tag:Trabalho tag:urgente,revisão').tagGroups).toEqual([['trabalho'], ['urgente', 'revisao']])
    expect(parseQuery('tag:').tagGroups).toBeUndefined()
    expect(parseQuery('tag:').text).toBe('tag:')
  })
  it('keeps quoted values together for tags, content and free text', () => {
    expect(parseQuery('tag:"em progresso" content:"nota fiscal" "meu arquivo"')).toMatchObject({
      tagGroups: [['em progresso']],
      content: 'nota fiscal',
      text: 'meu arquivo'
    })
  })
  it('requires one tag per group and all groups to match', () => {
    const entries = [entry('a.txt', 1), entry('b.txt', 1), entry('c.txt', 1)]
    const tags: Record<string, { name: string }[]> = {
      '/tmp/a.txt': [{ name: 'Trabalho' }, { name: 'Urgente' }],
      '/tmp/b.txt': [{ name: 'trabalho' }],
      '/tmp/c.txt': [{ name: 'Pessoal' }]
    }
    const tagsOf = (path: string) => tags[path] ?? []
    expect(filterEntries(entries, parseQuery('tag:trabalho'), tagsOf).map((item) => item.name)).toEqual(['a.txt', 'b.txt'])
    expect(filterEntries(entries, parseQuery('tag:trabalho tag:urgente'), tagsOf).map((item) => item.name)).toEqual(['a.txt'])
    expect(filterEntries(entries, parseQuery('tag:pessoal,urgente'), tagsOf).map((item) => item.name)).toEqual(['a.txt', 'c.txt'])
  })
  it('matches nothing when tags are requested without a tag source', () => {
    expect(filterEntries([entry('a.txt', 1)], parseQuery('tag:trabalho'))).toEqual([])
  })
  it('keeps directories first and sorts names naturally without mutating input', () => {
    const entries = [entry('10.txt', 10), entry('2.txt', 2), entry('folder', 0, 100, 'directory')]
    expect(sortEntries(entries, 'name', 'asc').map((item) => item.name)).toEqual(['folder', '2.txt', '10.txt'])
    expect(entries[0].name).toBe('10.txt')
  })
  it('sorts folders by displayed recursive size instead of filesystem metadata', () => {
    const entries = [entry('large', 1, 100, 'directory'), entry('small', 4096, 100, 'directory'), entry('file.txt', 0)]
    const sizes = { '/tmp/large': 1000, '/tmp/small': 10 }
    expect(sortEntries(entries, 'size', 'asc', sizes).map((item) => item.name)).toEqual(['small', 'large', 'file.txt'])
    expect(sortEntries(entries, 'size', 'desc', sizes).map((item) => item.name)).toEqual(['large', 'small', 'file.txt'])
  })
  it('mixes folders in with files when they are not pinned to the top', () => {
    const entries = [entry('b.txt', 1, 300), entry('alpha', 0, 100, 'directory'), entry('a.txt', 1, 200)]
    expect(sortEntries(entries, 'name', 'asc', {}, false).map((item) => item.name)).toEqual(['a.txt', 'alpha', 'b.txt'])
    expect(sortEntries(entries, 'modified', 'desc', {}, false).map((item) => item.name)).toEqual(['b.txt', 'a.txt', 'alpha'])
    expect(sortEntries(entries, 'name', 'asc', {}).map((item) => item.name)).toEqual(['alpha', 'a.txt', 'b.txt'])
  })
  it('orders entries by creation date', () => {
    const entries = [
      { ...entry('older.txt', 1), created: 100 },
      { ...entry('newest.txt', 1), created: 300 },
      { ...entry('middle.txt', 1), created: 200 }
    ]
    expect(sortEntries(entries, 'created', 'desc', {}, false).map((item) => item.name)).toEqual(['newest.txt', 'middle.txt', 'older.txt'])
    expect(sortEntries(entries, 'created', 'asc', {}, false).map((item) => item.name)).toEqual(['older.txt', 'middle.txt', 'newest.txt'])
  })
  it('falls back to the name when two entries share a timestamp', () => {
    const entries = [entry('b.txt', 1, 100), entry('a.txt', 1, 100)]
    expect(sortEntries(entries, 'modified', 'asc', {}, false).map((item) => item.name)).toEqual(['a.txt', 'b.txt'])
  })
  it('does not use directory metadata as a fallback for unknown sizes', () => {
    const entries = [entry('z-folder', 1, 100, 'directory'), entry('a-folder', 4096, 100, 'directory')]
    expect(sortEntries(entries, 'size', 'asc').map((item) => item.name)).toEqual(['a-folder', 'z-folder'])
  })

  it('resolves tagged paths from the index instead of a directory scan', () => {
    const taggedPaths = {
      '/deep/a/b/c/d/e/f/g/h/report.pdf': ['work', 'urgent'],
      '/docs/notes.txt': ['work'],
      '/docs/photo.png': ['personal']
    }
    const nameOf = (id: string) => ({ work: 'Trabalho', urgent: 'Urgente', personal: 'Pessoal' })[id]

    expect(matchingTagPaths([['trabalho']], taggedPaths, nameOf)).toEqual(['/deep/a/b/c/d/e/f/g/h/report.pdf', '/docs/notes.txt'])
    expect(matchingTagPaths([['trabalho'], ['urgente']], taggedPaths, nameOf)).toEqual(['/deep/a/b/c/d/e/f/g/h/report.pdf'])
    expect(matchingTagPaths([['pessoal', 'urgente']], taggedPaths, nameOf)).toEqual(['/deep/a/b/c/d/e/f/g/h/report.pdf', '/docs/photo.png'])
    expect(matchingTagPaths([['desconhecida']], taggedPaths, nameOf)).toEqual([])
    expect(matchingTagPaths([], taggedPaths, nameOf)).toEqual([])
  })

  it('ignores tags that no longer exist when resolving paths', () => {
    expect(matchingTagPaths([['trabalho']], { '/a.txt': ['removed'] }, () => undefined)).toEqual([])
  })
})
