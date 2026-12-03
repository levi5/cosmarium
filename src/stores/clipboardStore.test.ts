import { invoke } from '@tauri-apps/api/core'
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useClipboardSync } from '../hooks/useClipboardSync'
import { refreshFileClipboard, useClipboardStore } from './clipboardStore'

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }))

type Clipboard = { mode: 'copy' | 'cut' | null; paths: string[] }
let shared: Clipboard

beforeEach(async () => {
  shared = { mode: null, paths: [] }
  vi.mocked(invoke).mockImplementation(async (command, args) => {
    if (command === 'write_file_clipboard') {
      shared = (args as { clipboard: Clipboard }).clipboard
      return undefined
    }
    return shared
  })
  await refreshFileClipboard()
  vi.mocked(invoke).mockClear()
})

afterEach(cleanup)

it.each(['copy', 'cut'] as const)('publishes %s for another instance and shares clearing', async (mode) => {
  useClipboardStore.getState().setClipboard(mode, ['/source/file'])
  await refreshFileClipboard()
  expect(shared).toEqual({ mode, paths: ['/source/file'] })
  useClipboardStore.getState().clear()
  await refreshFileClipboard()
  expect(shared).toEqual({ mode: null, paths: [] })
})

it('loads another instance clipboard on startup, focus and opening a context menu', async () => {
  shared = { mode: 'copy', paths: ['/other/file'] }
  await act(async () => {
    renderHook(useClipboardSync)
  })
  expect(useClipboardStore.getState().paths).toEqual(['/other/file'])
  shared = { mode: 'cut', paths: ['/other/move'] }
  await act(async () => window.dispatchEvent(new Event('focus')))
  expect(useClipboardStore.getState().mode).toBe('cut')
  expect(useClipboardStore.getState().paths).toEqual(['/other/move'])
  shared = { mode: null, paths: [] }
  await act(async () => document.dispatchEvent(new Event('contextmenu')))
  expect(useClipboardStore.getState().paths).toEqual([])
})

it('does not overwrite a new local copy with an older read', async () => {
  let resolveRead!: (value: Clipboard) => void
  vi.mocked(invoke).mockImplementationOnce(
    () =>
      new Promise<Clipboard>((resolve) => {
        resolveRead = resolve
      })
  )
  const reading = refreshFileClipboard()
  await Promise.resolve()
  useClipboardStore.getState().setClipboard('cut', ['/new/file'])
  resolveRead({ mode: 'copy', paths: ['/old/file'] })
  await reading
  expect(useClipboardStore.getState().paths).toEqual(['/new/file'])
  await refreshFileClipboard()
})

it('serializes quick copy and clear writes', async () => {
  useClipboardStore.getState().setClipboard('copy', ['/first'])
  useClipboardStore.getState().setClipboard('cut', ['/second'])
  useClipboardStore.getState().clear()
  await refreshFileClipboard()
  expect(shared.paths).toEqual([])
})
