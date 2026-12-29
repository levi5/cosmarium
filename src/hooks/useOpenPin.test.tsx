import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { PreferencesProvider } from '../lib/preferences'
import { filesystem } from '../services/tauri/filesystem'
import { useNoticeStore } from '../stores/noticeStore'
import { useOpenPin } from './useOpenPin'

const workspace = vi.hoisted(() => ({ navigateTo: vi.fn() }))
const openEntry = vi.hoisted(() => ({ openPath: vi.fn(async () => undefined) }))
vi.mock('../lib/files', () => ({ useFileWorkspace: () => workspace }))
vi.mock('../lib/openEntry', () => ({ openPath: openEntry.openPath }))
vi.mock('../services/tauri/filesystem', () => ({ filesystem: { missingPaths: vi.fn(async () => []) } }))

const wrapper = ({ children }: { children: ReactNode }) => <PreferencesProvider>{children}</PreferencesProvider>

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  useNoticeStore.setState({ notice: null })
})
afterEach(() => useNoticeStore.getState().dismiss())

it('reports a pin whose path is gone instead of navigating nowhere', async () => {
  vi.mocked(filesystem.missingPaths).mockResolvedValue(['/gone/projects'])
  const { result } = renderHook(() => useOpenPin(), { wrapper })

  await result.current({ path: '/gone/projects', name: 'projects', kind: 'directory' })

  expect(workspace.navigateTo).not.toHaveBeenCalled()
  await waitFor(() => expect(useNoticeStore.getState().notice?.text).toContain('projects'))
  expect(useNoticeStore.getState().notice?.tone).toBe('error')
})

it('opens an existing pin and keeps quiet', async () => {
  const { result } = renderHook(() => useOpenPin(), { wrapper })

  await result.current({ path: '/home/report.pdf', name: 'report.pdf', kind: 'file' })
  expect(openEntry.openPath).toHaveBeenCalledWith('/home/report.pdf')

  await result.current({ path: '/home/docs', name: 'docs', kind: 'directory' })
  expect(workspace.navigateTo).toHaveBeenCalledWith('/home/docs')
  expect(useNoticeStore.getState().notice).toBeNull()
})

it('surfaces a failure to open a file instead of swallowing it', async () => {
  openEntry.openPath.mockRejectedValueOnce(new Error('No application found'))
  const { result } = renderHook(() => useOpenPin(), { wrapper })

  await result.current({ path: '/home/report.pdf', name: 'report.pdf', kind: 'file' })

  await waitFor(() => expect(useNoticeStore.getState().notice?.text).toContain('No application found'))
})

it('still opens the pin when the existence check itself fails', async () => {
  vi.mocked(filesystem.missingPaths).mockRejectedValueOnce(new Error('backend down'))
  const { result } = renderHook(() => useOpenPin(), { wrapper })

  await result.current({ path: '/home/docs', name: 'docs', kind: 'directory' })
  expect(workspace.navigateTo).toHaveBeenCalledWith('/home/docs')
})
