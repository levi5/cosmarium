import { describe, expect, it } from 'vitest'
import { isWithin, isWithinAny, relocatedPath } from './entryPaths'

describe('entry paths', () => {
  it('treats a folder as containing itself and its descendants on both separators', () => {
    expect(isWithin('/docs', '/docs')).toBe(true)
    expect(isWithin('/docs/report.pdf', '/docs')).toBe(true)
    expect(isWithin('C:\\docs\\report.pdf', 'C:\\docs')).toBe(true)
    expect(isWithin('/docs-backup/report.pdf', '/docs')).toBe(false)
    expect(isWithin('/other', '/docs')).toBe(false)
  })

  it('matches any of several roots', () => {
    expect(isWithinAny('/a/b.txt', ['/x', '/a'])).toBe(true)
    expect(isWithinAny('/a/b.txt', ['/x', '/y'])).toBe(false)
    expect(isWithinAny('/a/b.txt', [])).toBe(false)
  })

  it('rewrites a path and its descendants onto a new root', () => {
    expect(relocatedPath('/docs', '/docs', '/archive')).toBe('/archive')
    expect(relocatedPath('/docs/a/b.txt', '/docs', '/archive')).toBe('/archive/a/b.txt')
    expect(relocatedPath('/elsewhere/b.txt', '/docs', '/archive')).toBe('/elsewhere/b.txt')
  })
})
