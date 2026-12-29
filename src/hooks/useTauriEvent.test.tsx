import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { useNoticeStore } from '../stores/noticeStore'
import { useTauriEvent } from './useTauriEvent'

const tauri = vi.hoisted(() => ({ listen: vi.fn() }))
vi.mock('@tauri-apps/api/event', () => ({ listen: tauri.listen }))

beforeEach(() => {
  vi.clearAllMocks()
  useNoticeStore.setState({ notice: null })
})

it('delivers payloads and unsubscribes when it goes away', async () => {
  let handler: ((event: { payload: number }) => void) | undefined
  const off = vi.fn()
  tauri.listen.mockImplementation((_name: string, callback: (event: { payload: number }) => void) => {
    handler = callback
    return Promise.resolve(off)
  })
  const received: number[] = []
  const { unmount } = renderHook(() => useTauriEvent<number>('cosmarium://test', (payload) => received.push(payload)))

  await waitFor(() => expect(handler).toBeDefined())
  handler?.({ payload: 7 })
  expect(received).toEqual([7])

  unmount()
  expect(off).toHaveBeenCalledOnce()
})

it('reports a subscription that could not be set up instead of failing silently', async () => {
  tauri.listen.mockRejectedValue(new Error('no backend'))
  renderHook(() => useTauriEvent<number>('cosmarium://test', vi.fn(), (message) => `Live updates are off: ${message}`))

  await waitFor(() => expect(useNoticeStore.getState().notice?.text).toBe('Live updates are off: no backend'))
  expect(useNoticeStore.getState().notice?.tone).toBe('error')
})

it('stays quiet when the subscription fails after the caller is gone', async () => {
  let reject: ((reason: Error) => void) | undefined
  tauri.listen.mockReturnValue(
    new Promise((_resolve, fail) => {
      reject = fail
    })
  )
  const { unmount } = renderHook(() => useTauriEvent<number>('cosmarium://test', vi.fn()))
  unmount()
  reject?.(new Error('too late'))

  await Promise.resolve()
  expect(useNoticeStore.getState().notice).toBeNull()
})
