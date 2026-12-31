import { afterEach, describe, expect, it } from 'vitest'
import type { Volume } from '../types/explorer'
import { hiddenVolumeCount, isDriveHidden, toggleMountPoint, useHiddenDriveStore, visibleVolumes } from './hiddenDriveStore'

const data: Volume = { name: '/dev/nvme0n1p2', mount_point: '/media/data', total_space: 100, available_space: 50 }
const backup: Volume = { name: '/dev/sdb1', mount_point: '/media/backup', total_space: 200, available_space: 150, removable: true }
const volumes = [data, backup]

afterEach(() => {
  useHiddenDriveStore.setState({ hidden: [], revealed: false })
  localStorage.clear()
})

describe('hidden drives', () => {
  it('hides only the chosen drive and keeps the list order', () => {
    const hidden = toggleMountPoint([], data.mount_point)
    expect(hidden).toEqual([data.mount_point])
    expect(isDriveHidden(hidden, data.mount_point)).toBe(true)
    expect(isDriveHidden(hidden, backup.mount_point)).toBe(false)
    expect(visibleVolumes(volumes, hidden, false)).toEqual([backup])
    expect(hiddenVolumeCount(volumes, hidden)).toBe(1)
  })

  it('unhides a drive without touching the others', () => {
    const hidden = toggleMountPoint([data.mount_point, backup.mount_point], data.mount_point)
    expect(hidden).toEqual([backup.mount_point])
    expect(visibleVolumes(volumes, hidden, false)).toEqual([data])
  })

  it('shows every drive while hidden ones are revealed', () => {
    const hidden = [data.mount_point]
    expect(visibleVolumes(volumes, hidden, true)).toEqual(volumes)
    expect(visibleVolumes(volumes, [], false)).toBe(volumes)
  })

  it('ignores hidden mount points that are no longer plugged in', () => {
    const hidden = ['/media/removed']
    expect(visibleVolumes(volumes, hidden, false)).toEqual(volumes)
    expect(hiddenVolumeCount(volumes, hidden)).toBe(0)
  })

  it('persists hidden drives but reveals nothing after a restart', async () => {
    useHiddenDriveStore.getState().toggleHidden(data.mount_point)
    useHiddenDriveStore.getState().setRevealed(true)
    const persisted = localStorage.getItem('cosmarium.hidden-drives')
    expect(persisted).toContain(data.mount_point)
    expect(persisted).not.toContain('revealed')
    useHiddenDriveStore.setState({ hidden: [], revealed: false })
    localStorage.setItem('cosmarium.hidden-drives', persisted ?? '')
    await useHiddenDriveStore.persist.rehydrate()
    expect(useHiddenDriveStore.getState().hidden).toEqual([data.mount_point])
    expect(useHiddenDriveStore.getState().revealed).toBe(false)
  })
})
