import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Volume } from '../types/explorer'

type HiddenDriveState = {
  hidden: string[]
  revealed: boolean
  toggleHidden: (mountPoint: string) => void
  setRevealed: (revealed: boolean) => void
}

export function toggleMountPoint(hidden: string[], mountPoint: string): string[] {
  return hidden.includes(mountPoint) ? hidden.filter((path) => path !== mountPoint) : [...hidden, mountPoint]
}

export function isDriveHidden(hidden: string[], mountPoint: string): boolean {
  return hidden.includes(mountPoint)
}

export function visibleVolumes(volumes: Volume[], hidden: string[], revealed: boolean): Volume[] {
  if (revealed || !hidden.length) return volumes
  return volumes.filter((volume) => !hidden.includes(volume.mount_point))
}

export function hiddenVolumeCount(volumes: Volume[], hidden: string[]): number {
  return volumes.filter((volume) => hidden.includes(volume.mount_point)).length
}

export const useHiddenDriveStore = create<HiddenDriveState>()(
  persist(
    (set) => ({
      hidden: [],
      revealed: false,
      toggleHidden: (mountPoint) =>
        set((state) => {
          const hidden = toggleMountPoint(state.hidden, mountPoint)
          return { hidden, revealed: hidden.length > 0 && state.revealed }
        }),
      setRevealed: (revealed) => set({ revealed })
    }),
    {
      name: 'cosmarium.hidden-drives',
      partialize: (state) => ({ hidden: state.hidden })
    }
  )
)
