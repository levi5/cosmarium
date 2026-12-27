import { expect, it } from 'vitest'
import { fileTypeKey, pinApplication, pinnedApplication, unpinApplication, useOpenWithStore } from './openWithStore'

it('derives the pin key from the file extension', () => {
  expect(fileTypeKey('/docs/report.PDF')).toBe('.pdf')
  expect(fileTypeKey('C:\\docs\\notes.txt')).toBe('.txt')
  expect(fileTypeKey('/usr/bin/zsh')).toBe('')
  expect(fileTypeKey('/home/user/.bashrc')).toBe('')
})

it('pins and unpins an application per file type', () => {
  const pinned = pinApplication({}, '.pdf', 'reader.desktop')
  expect(pinned).toEqual({ '.pdf': 'reader.desktop' })
  expect(pinApplication(pinned, '.pdf', 'other.desktop')).toEqual({ '.pdf': 'other.desktop' })
  expect(pinApplication(pinned, '.pdf', '')).toEqual({})
  expect(unpinApplication(pinned, '.pdf')).toEqual({})
  expect(pinned).toEqual({ '.pdf': 'reader.desktop' })
})

it('resolves the application pinned for a path', () => {
  const defaults = { '.pdf': 'reader.desktop' }
  expect(pinnedApplication(defaults, '/docs/report.pdf')).toBe('reader.desktop')
  expect(pinnedApplication(defaults, '/docs/notes.txt')).toBeNull()
})

it('keeps the pinned choices in the store', () => {
  useOpenWithStore.setState({ defaults: {} })
  useOpenWithStore.getState().setDefaultApp('.pdf', 'reader.desktop')
  expect(useOpenWithStore.getState().defaults).toEqual({ '.pdf': 'reader.desktop' })
  useOpenWithStore.getState().clearDefaultApp('.pdf')
  expect(useOpenWithStore.getState().defaults).toEqual({})
})
