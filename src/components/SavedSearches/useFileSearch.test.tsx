import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { filesystem } from '../../services/tauri/filesystem'
import { useFileSearch } from './useFileSearch'

vi.mock('../../services/tauri/filesystem', () => ({
  filesystem: { searchEntries: vi.fn(async () => []), entriesForPaths: vi.fn(async () => []) }
}))

const deep = '/docs/a/b/c/d/e/f/g/h/i/report.pdf'
const resolveTagPaths = () => [deep, '/elsewhere/other.pdf']

afterEach(() => {
  vi.clearAllMocks()
  vi.useRealTimers()
})

it('answers a tag query from the tag index, reaching past the scan depth and skipping other roots', async () => {
  const { result } = renderHook(() => useFileSearch('tag:work', '/docs', false, true, [], resolveTagPaths))

  await waitFor(() => expect(filesystem.entriesForPaths).toHaveBeenCalledWith([deep]))
  expect(filesystem.searchEntries).not.toHaveBeenCalled()
  await waitFor(() => expect(result.current.searching).toBe(false))
})

it('does not call the backend when no tag matches', async () => {
  renderHook(() => useFileSearch('tag:missing', '/docs', false, true, [], () => []))

  await waitFor(() => expect(filesystem.entriesForPaths).not.toHaveBeenCalled())
  expect(filesystem.searchEntries).not.toHaveBeenCalled()
})

it('still scans when the query needs file contents', async () => {
  renderHook(() => useFileSearch('tag:work content:invoice', '/docs', false, true, [], resolveTagPaths))

  await waitFor(() => expect(filesystem.searchEntries).toHaveBeenCalled())
  expect(filesystem.entriesForPaths).not.toHaveBeenCalled()
  expect(vi.mocked(filesystem.searchEntries).mock.calls[0][0]).not.toHaveProperty('tagGroups')
})

it('scans as before for queries without tags', async () => {
  renderHook(() => useFileSearch('report', '/docs', false, true, [], resolveTagPaths))

  await waitFor(() => expect(filesystem.searchEntries).toHaveBeenCalled())
  expect(filesystem.entriesForPaths).not.toHaveBeenCalled()
})
