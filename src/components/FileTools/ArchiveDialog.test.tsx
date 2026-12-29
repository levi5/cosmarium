import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { FileEntry } from '../../types/explorer'
import { ArchiveDialog } from './ArchiveDialog'
import { toolsApi } from './api'
import { toolMessages } from './messages'

vi.mock('./api', () => ({ toolsApi: { compress: vi.fn().mockResolvedValue('/home/Archive.tar.gz'), extract: vi.fn().mockResolvedValue('/home/photos') } }))

const labels = toolMessages('en')
const entry = (name: string): FileEntry => ({ name, path: `/home/${name}`, kind: 'file', size: 1, modified: null, accessed: null, hidden: false })

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

it('appends the chosen format to the archive name', async () => {
  render(<ArchiveDialog mode="compress" entries={[entry('photo.png')]} destination="/home" labels={labels} onClose={vi.fn()} onComplete={vi.fn()} />)

  fireEvent.change(screen.getByLabelText(labels.format), { target: { value: 'tar.gz' } })
  fireEvent.change(screen.getByLabelText(labels.name), { target: { value: 'Backup' } })
  fireEvent.click(screen.getByRole('button', { name: labels.apply }))

  await waitFor(() => expect(toolsApi.compress).toHaveBeenCalledWith(['/home/photo.png'], '/home', 'Backup.tar.gz'))
})

it('suggests the archive name without its extension when extracting', async () => {
  render(<ArchiveDialog mode="extract" entries={[entry('photos.tar.gz')]} destination="/home" labels={labels} onClose={vi.fn()} onComplete={vi.fn()} />)

  expect(screen.queryByLabelText(labels.format)).toBeNull()
  expect((screen.getByLabelText(labels.name) as HTMLInputElement).value).toBe('photos')
  fireEvent.click(screen.getByRole('button', { name: labels.apply }))

  await waitFor(() => expect(toolsApi.extract).toHaveBeenCalledWith('/home/photos.tar.gz', '/home', 'photos'))
})
