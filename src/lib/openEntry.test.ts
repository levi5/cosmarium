import { beforeEach, expect, it, vi } from 'vitest'
import { filesystem } from '../services/tauri/filesystem'
import { useOpenWithStore } from '../stores/openWithStore'
import { openPath } from './openEntry'

vi.mock('../services/tauri/filesystem', () => ({
  filesystem: { openWithDefault: vi.fn(), openWithApplication: vi.fn() }
}))

beforeEach(() => {
  vi.resetAllMocks()
  useOpenWithStore.setState({ defaults: {} })
})

it('uses the system default when no application is pinned', async () => {
  await openPath('/docs/report.pdf')
  expect(filesystem.openWithDefault).toHaveBeenCalledWith('/docs/report.pdf')
  expect(filesystem.openWithApplication).not.toHaveBeenCalled()
})

it('uses the application pinned for the file type', async () => {
  useOpenWithStore.setState({ defaults: { '.pdf': 'reader.desktop' } })
  await openPath('/docs/report.PDF')
  expect(filesystem.openWithApplication).toHaveBeenCalledWith('/docs/report.PDF', 'reader.desktop')
  expect(filesystem.openWithDefault).not.toHaveBeenCalled()
})

it('falls back to the system default when the pinned application fails', async () => {
  useOpenWithStore.setState({ defaults: { '.pdf': 'gone.desktop' } })
  vi.mocked(filesystem.openWithApplication).mockRejectedValueOnce(new Error('missing'))
  await openPath('/docs/report.pdf')
  expect(filesystem.openWithDefault).toHaveBeenCalledWith('/docs/report.pdf')
})
