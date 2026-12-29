import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { filesystem } from '../services/tauri/filesystem'
import { useMissingPaths } from './useMissingPaths'

vi.mock('../services/tauri/filesystem', () => ({ filesystem: { missingPaths: vi.fn(async () => []) } }))
vi.mock('./useTauriEvent', () => ({ useTauriEvent: vi.fn() }))

beforeEach(() => vi.clearAllMocks())

it('reports which of the given paths are gone', async () => {
  vi.mocked(filesystem.missingPaths).mockResolvedValue(['/gone'])
  const { result } = renderHook(() => useMissingPaths(['/gone', '/here']))

  await waitFor(() => expect(result.current.has('/gone')).toBe(true))
  expect(result.current.has('/here')).toBe(false)
})

it('does not ask the backend for an empty list', async () => {
  const { result } = renderHook(() => useMissingPaths([]))

  await waitFor(() => expect(result.current.size).toBe(0))
  expect(filesystem.missingPaths).not.toHaveBeenCalled()
})

it('treats a failed check as nothing missing, so pins stay usable', async () => {
  vi.mocked(filesystem.missingPaths).mockRejectedValue(new Error('backend down'))
  const { result } = renderHook(() => useMissingPaths(['/unknown']))

  await waitFor(() => expect(filesystem.missingPaths).toHaveBeenCalled())
  expect(result.current.size).toBe(0)
})
