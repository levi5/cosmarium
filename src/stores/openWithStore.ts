import { create } from 'zustand'
import { persist } from 'zustand/middleware'

type OpenWithState = {
  defaults: Record<string, string>
  setDefaultApp: (key: string, appId: string) => void
  clearDefaultApp: (key: string) => void
}

export function fileTypeKey(path: string): string {
  const name = path.split(/[/\\]/).filter(Boolean).pop() || path
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(dot).toLowerCase() : ''
}

export function pinApplication(defaults: Record<string, string>, key: string, appId: string): Record<string, string> {
  const next = { ...defaults }
  if (!appId) delete next[key]
  else next[key] = appId
  return next
}

export function unpinApplication(defaults: Record<string, string>, key: string): Record<string, string> {
  const next = { ...defaults }
  delete next[key]
  return next
}

export function pinnedApplication(defaults: Record<string, string>, path: string): string | null {
  return defaults[fileTypeKey(path)] ?? null
}

export const useOpenWithStore = create<OpenWithState>()(
  persist(
    (set) => ({
      defaults: {},
      setDefaultApp: (key, appId) => set((state) => ({ defaults: pinApplication(state.defaults, key, appId) })),
      clearDefaultApp: (key) => set((state) => ({ defaults: unpinApplication(state.defaults, key) }))
    }),
    {
      name: 'cosmarium.open-with-defaults',
      partialize: (state) => ({ defaults: state.defaults })
    }
  )
)
