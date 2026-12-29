import { beforeEach, expect, it, vi } from 'vitest'
import { filesystem } from '../../services/tauri/filesystem'
import { toolsApi } from './api'
import { compressEntries, extractEntry, freeName } from './run'

vi.mock('../../services/tauri/filesystem', () => ({ filesystem: { missingPaths: vi.fn() } }))
vi.mock('./api', () => ({ toolsApi: { compress: vi.fn(async () => ''), extract: vi.fn(async () => '') } }))

const file = (name: string) => ({ path: `/docs/${name}`, name, kind: 'file' as const, size: 1, modified: null, accessed: null, hidden: false })

function taken(...paths: string[]) {
  vi.mocked(filesystem.missingPaths).mockImplementation(async (candidates: string[]) => candidates.filter((path) => !paths.includes(path)))
}

beforeEach(() => vi.clearAllMocks())

it('names the archive after a single entry and compresses it in place', async () => {
  taken()
  await compressEntries([file('report.pdf')], '/docs', 'zip')
  expect(toolsApi.compress).toHaveBeenCalledWith(['/docs/report.pdf'], '/docs', 'report.pdf.zip')
})

it('steps around names already on disk instead of refusing to overwrite', async () => {
  taken('/docs/report.zip', '/docs/report (2).zip')
  expect(await freeName('/docs', 'report', '.zip')).toBe('report (3).zip')
})

it('bundles a multiple selection under one name', async () => {
  taken()
  await compressEntries([file('a.txt'), file('b.txt')], '/docs', 'tar.gz')
  expect(toolsApi.compress).toHaveBeenCalledWith(['/docs/a.txt', '/docs/b.txt'], '/docs', 'Archive.tar.gz')
})

it('extracts into a folder named after the archive', async () => {
  taken()
  await extractEntry(file('bundle.tar.gz'), '/docs')
  expect(toolsApi.extract).toHaveBeenCalledWith('/docs/bundle.tar.gz', '/docs', 'bundle')
})

it('gives up rather than looping forever when every name is taken', async () => {
  vi.mocked(filesystem.missingPaths).mockResolvedValue([])
  await expect(freeName('/docs', 'report', '.zip')).rejects.toThrow('/docs')
  expect(toolsApi.compress).not.toHaveBeenCalled()
})
