import { beforeEach, expect, it, vi } from 'vitest'
import { filesystem } from '../services/tauri/filesystem'
import { folderArchiveTarget } from './archiveTargets'

vi.mock('../services/tauri/filesystem', () => ({
  filesystem: { entriesForPaths: vi.fn(), getParent: vi.fn() }
}))

const folder = { path: '/home/user/docs', name: 'docs', kind: 'directory' as const, size: 0, modified: null, accessed: null, hidden: false }

beforeEach(() => vi.clearAllMocks())

it('compresses a folder into its parent, so the archive is not written inside what it archives', async () => {
  vi.mocked(filesystem.entriesForPaths).mockResolvedValue([folder])
  vi.mocked(filesystem.getParent).mockResolvedValue('/home/user')

  expect(await folderArchiveTarget('/home/user/docs')).toEqual({ entry: folder, destination: '/home/user' })
})

it('fails loudly when the folder is gone', async () => {
  vi.mocked(filesystem.entriesForPaths).mockResolvedValue([])

  await expect(folderArchiveTarget('/home/user/gone')).rejects.toThrow('/home/user/gone')
  expect(filesystem.getParent).not.toHaveBeenCalled()
})
