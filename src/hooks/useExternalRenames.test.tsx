import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { FS_RENAMED_EVENT, type RenamePair, useExternalRenames } from './useExternalRenames'

const tauri = vi.hoisted(() => ({ listen: vi.fn() }))
vi.mock('@tauri-apps/api/event', () => ({ listen: tauri.listen }))

afterEach(() => vi.clearAllMocks())

function captureHandler() {
  let handler: ((event: { payload: RenamePair[] }) => void) | undefined
  const off = vi.fn()
  tauri.listen.mockImplementation((_name: string, callback: (event: { payload: RenamePair[] }) => void) => {
    handler = callback
    return Promise.resolve(off)
  })
  return { emit: (payload: RenamePair[]) => handler?.({ payload }), off }
}

it('relocates metadata for renames reported by the watcher', async () => {
  const listener = captureHandler()
  const onRenamed = vi.fn()
  renderHook(() => useExternalRenames(onRenamed))

  await waitFor(() => expect(tauri.listen).toHaveBeenCalledWith(FS_RENAMED_EVENT, expect.any(Function)))
  listener.emit([
    { from: '/docs/old.txt', to: '/docs/new.txt' },
    { from: '/same', to: '/same' },
    { from: '', to: '/orphan' }
  ])

  expect(onRenamed).toHaveBeenCalledTimes(1)
  expect(onRenamed).toHaveBeenCalledWith('/docs/old.txt', '/docs/new.txt')
})

it('stops listening when it goes away and survives a missing backend', async () => {
  const listener = captureHandler()
  const { unmount } = renderHook(() => useExternalRenames(vi.fn()))
  await waitFor(() => expect(tauri.listen).toHaveBeenCalled())
  unmount()
  expect(listener.off).toHaveBeenCalledOnce()

  tauri.listen.mockRejectedValueOnce(new Error('no backend'))
  expect(() => renderHook(() => useExternalRenames(vi.fn()))).not.toThrow()
})
