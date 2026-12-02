import { invoke } from '@tauri-apps/api/core'
import { afterEach, expect, it, vi } from 'vitest'
import type { SearchFilters } from '../../types/explorer'
import { filesystem } from './filesystem'

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }))
vi.mock('../../lib/id', () => ({ newOperationId: () => 'search-test' }))
afterEach(() => vi.resetAllMocks())

const query: SearchFilters = { root: '/docs', text: 'test', kind: 'all', extensions: [], minSize: 0, maxDepth: 8, includeHidden: false, limit: 5000 }

it('cleans up a registration even when aborted before registration finishes', async () => {
  let registered!: () => void
  vi.mocked(invoke).mockImplementation((command) => {
    if (command === 'prepare_search') return new Promise<void>((resolve) => (registered = resolve))
    return Promise.resolve()
  })
  const controller = new AbortController()
  const search = filesystem.searchEntries(query, controller.signal)
  const rejected = expect(search).rejects.toThrow()
  controller.abort()
  registered()
  await rejected
  expect(invoke).toHaveBeenCalledWith('cancel_search', { id: 'search-test' })
  expect(vi.mocked(invoke).mock.calls.some(([command]) => command === 'search_entries')).toBe(false)
})

it('sends cancellation while a backend search is running', async () => {
  let complete!: (entries: never[]) => void
  vi.mocked(invoke).mockImplementation((command) => {
    if (command === 'search_entries') return new Promise<never[]>((resolve) => (complete = resolve))
    return Promise.resolve()
  })
  const controller = new AbortController()
  const search = filesystem.searchEntries(query, controller.signal)
  await Promise.resolve()
  controller.abort()
  expect(invoke).toHaveBeenCalledWith('cancel_search', { id: 'search-test' })
  complete([])
  await search
})
