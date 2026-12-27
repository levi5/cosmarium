import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { entryName } from '../lib/sectionFilter'
import { updateAlias } from './driveAliasStore'

type PathAliasState = {
  aliases: Record<string, string>
  setAlias: (path: string, value: string) => void
}

export function pathLabel(path: string, aliases: Record<string, string>): string {
  return aliases[path] || entryName(path)
}

export const usePathAliasStore = create<PathAliasState>()(
  persist(
    (set) => ({
      aliases: {},
      setAlias: (path, value) => set((state) => ({ aliases: updateAlias(state.aliases, path, value) }))
    }),
    {
      name: 'cosmarium.path-aliases',
      partialize: (state) => ({ aliases: state.aliases })
    }
  )
)
