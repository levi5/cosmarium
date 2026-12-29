import { describe, expect, it } from 'vitest'
import { isExtractable, stripArchiveExtension } from './formats'

describe('archive formats', () => {
  it('recognises the formats the backend can open', () => {
    for (const name of ['bundle.zip', 'bundle.TAR', 'bundle.tar.gz', 'bundle.tgz']) expect(isExtractable(name)).toBe(true)
    for (const name of ['bundle.rar', 'bundle.7z', 'bundle', 'notes.txt', 'bundle.gz']) expect(isExtractable(name)).toBe(false)
  })

  it('suggests an output name without the archive extension', () => {
    expect(stripArchiveExtension('photos.tar.gz')).toBe('photos')
    expect(stripArchiveExtension('photos.TGZ')).toBe('photos')
    expect(stripArchiveExtension('report.v2.zip')).toBe('report.v2')
    expect(stripArchiveExtension('notes.txt')).toBe('notes.txt')
  })
})
