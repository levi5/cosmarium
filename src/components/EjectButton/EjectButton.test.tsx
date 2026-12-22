import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { isWithinPath } from '../../lib/format'
import { filesystem } from '../../services/tauri/filesystem'
import type { Volume } from '../../types/explorer'
import { EjectButton } from '.'

vi.mock('../../services/tauri/filesystem', () => ({ filesystem: { ejectVolume: vi.fn() } }))
vi.mock('../../lib/preferences', () => ({ usePreferences: () => ({ language: 'en' }) }))

const workspace = vi.hoisted(() => ({
  currentPath: '/media/user/PENDRIVE/photos',
  locations: { home: '/home/user' },
  navigateTo: vi.fn(),
  refreshVolumes: vi.fn().mockResolvedValue(undefined)
}))
vi.mock('../../lib/files', () => ({ useFileWorkspace: () => workspace }))

const pendrive: Volume = { name: '/dev/sdb1', mount_point: '/media/user/PENDRIVE', total_space: 100, available_space: 50, removable: true }

beforeEach(() => {
  vi.mocked(filesystem.ejectVolume).mockResolvedValue(undefined)
  workspace.currentPath = '/media/user/PENDRIVE/photos'
})
afterEach(cleanup)

it('hides the control for drives that are not removable', () => {
  const { container } = render(<EjectButton volume={{ ...pendrive, removable: false }} />)
  expect(container.innerHTML).toBe('')
})

it('asks for confirmation before ejecting and leaves the drive alone on cancel', async () => {
  render(<EjectButton volume={pendrive} />)
  fireEvent.click(screen.getByRole('button', { name: 'Eject safely: /dev/sdb1' }))
  expect(screen.getByText(/Eject "\/dev\/sdb1"\?/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  await waitFor(() => expect(screen.queryByText(/Eject "\/dev\/sdb1"\?/)).toBeNull())
  expect(filesystem.ejectVolume).not.toHaveBeenCalled()
})

it('ejects the drive, navigates out of it and refreshes once acknowledged', async () => {
  render(<EjectButton volume={pendrive} />)
  fireEvent.click(screen.getByRole('button', { name: 'Eject safely: /dev/sdb1' }))
  fireEvent.click(screen.getByRole('button', { name: 'Eject safely' }))
  await waitFor(() => expect(filesystem.ejectVolume).toHaveBeenCalledWith('/media/user/PENDRIVE'))
  expect(workspace.navigateTo).toHaveBeenCalledWith('/home/user')
  expect(await screen.findByText(/safely unplug/)).toBeTruthy()
  expect(workspace.refreshVolumes).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'OK' }))
  expect(workspace.refreshVolumes).toHaveBeenCalled()
})

it('keeps the drive listed and reports why an eject failed', async () => {
  vi.mocked(filesystem.ejectVolume).mockRejectedValueOnce('target is busy')
  render(<EjectButton volume={pendrive} />)
  fireEvent.click(screen.getByRole('button', { name: 'Eject safely: /dev/sdb1' }))
  fireEvent.click(screen.getByRole('button', { name: 'Eject safely' }))
  expect(await screen.findByText(/Could not eject .* target is busy/)).toBeTruthy()
  expect(workspace.navigateTo).not.toHaveBeenCalled()
})

it('stays on the current folder when it lives outside the ejected drive', async () => {
  workspace.currentPath = '/home/user/documents'
  render(<EjectButton volume={pendrive} />)
  fireEvent.click(screen.getByRole('button', { name: 'Eject safely: /dev/sdb1' }))
  fireEvent.click(screen.getByRole('button', { name: 'Eject safely' }))
  await waitFor(() => expect(filesystem.ejectVolume).toHaveBeenCalled())
  expect(workspace.navigateTo).not.toHaveBeenCalled()
})

it('matches folders inside a mount point without matching siblings', () => {
  expect(isWithinPath('/media/user/PENDRIVE', '/media/user/PENDRIVE')).toBe(true)
  expect(isWithinPath('/media/user/PENDRIVE/a/b', '/media/user/PENDRIVE')).toBe(true)
  expect(isWithinPath('E:\\photos', 'E:\\')).toBe(true)
  expect(isWithinPath('/media/user/PENDRIVE2', '/media/user/PENDRIVE')).toBe(false)
  expect(isWithinPath('/home/user', '/media/user/PENDRIVE')).toBe(false)
  expect(isWithinPath('', '/media')).toBe(false)
})
