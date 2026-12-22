import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { IconName } from '../components/base/Icon'
import { DEFAULT_SPACE_ICON, SPACES_STORAGE_KEY } from '../constants/spaces'
import { STORAGE } from '../constants/storage'
import { newId } from '../lib/id'

export type SpacePin = { path: string; name: string }

export type Space = {
  id: string
  name: string
  icon: IconName
  pins: SpacePin[]
  path: string | null
}

type SpaceState = {
  spaces: Space[]
  activeId: string
  overviewOpen: boolean
  setOverviewOpen: (open: boolean) => void
  setActive: (id: string) => void
  cycle: (step: number) => void
  addSpace: () => string
  removeSpace: (id: string) => void
  updateSpace: (id: string, patch: Partial<Pick<Space, 'name' | 'icon'>>) => void
  moveSpace: (id: string, targetId: string) => void
  pin: (item: SpacePin, spaceId?: string) => void
  unpin: (path: string, spaceId?: string) => void
  rememberPath: (path: string) => void
}

function legacyPins(): SpacePin[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE.quickAccess) || '[]')
    if (!Array.isArray(stored)) return []
    return stored.filter((item): item is SpacePin => Boolean(item) && typeof item === 'object' && 'path' in item && 'name' in item)
  } catch {
    return []
  }
}

export function createSpace(pins: SpacePin[] = []): Space {
  return { id: newId(), name: '', icon: DEFAULT_SPACE_ICON, pins, path: null }
}

export function initialSpaces(): Pick<SpaceState, 'spaces' | 'activeId'> {
  const space = createSpace(legacyPins())
  return { spaces: [space], activeId: space.id }
}

function withSpace(spaces: Space[], id: string, update: (space: Space) => Space): Space[] {
  return spaces.map((space) => (space.id === id ? update(space) : space))
}

export const useSpaceStore = create<SpaceState>()(
  persist(
    (set, get) => ({
      ...initialSpaces(),
      overviewOpen: false,
      setOverviewOpen: (overviewOpen) => set({ overviewOpen }),
      setActive: (activeId) => set((state) => (state.spaces.some((space) => space.id === activeId) ? { activeId } : state)),
      cycle: (step) =>
        set((state) => {
          const index = state.spaces.findIndex((space) => space.id === state.activeId)
          if (index < 0 || state.spaces.length < 2) return state
          const next = (index + step + state.spaces.length) % state.spaces.length
          return { activeId: state.spaces[next].id }
        }),
      addSpace: () => {
        const space = createSpace()
        set((state) => ({ spaces: [...state.spaces, space], activeId: space.id }))
        return space.id
      },
      removeSpace: (id) =>
        set((state) => {
          if (state.spaces.length < 2) return state
          const spaces = state.spaces.filter((space) => space.id !== id)
          return { spaces, activeId: state.activeId === id ? spaces[0].id : state.activeId }
        }),
      updateSpace: (id, patch) => set((state) => ({ spaces: withSpace(state.spaces, id, (space) => ({ ...space, ...patch })) })),
      moveSpace: (id, targetId) =>
        set((state) => {
          const from = state.spaces.findIndex((space) => space.id === id)
          const to = state.spaces.findIndex((space) => space.id === targetId)
          if (from < 0 || to < 0 || from === to) return state
          const spaces = [...state.spaces]
          const [moved] = spaces.splice(from, 1)
          spaces.splice(to, 0, moved)
          return { spaces }
        }),
      pin: (item, spaceId) =>
        set((state) => ({
          spaces: withSpace(state.spaces, spaceId ?? state.activeId, (space) =>
            space.pins.some((pin) => pin.path === item.path) ? space : { ...space, pins: [...space.pins, item] }
          )
        })),
      unpin: (path, spaceId) =>
        set((state) => ({
          spaces: withSpace(state.spaces, spaceId ?? state.activeId, (space) => ({ ...space, pins: space.pins.filter((pin) => pin.path !== path) }))
        })),
      rememberPath: (path) => {
        if (!path || get().spaces.find((space) => space.id === get().activeId)?.path === path) return
        set((state) => ({ spaces: withSpace(state.spaces, state.activeId, (space) => ({ ...space, path })) }))
      }
    }),
    {
      name: SPACES_STORAGE_KEY,
      partialize: (state) => ({ spaces: state.spaces, activeId: state.activeId })
    }
  )
)

export function activeSpace(state: Pick<SpaceState, 'spaces' | 'activeId'>): Space {
  return state.spaces.find((space) => space.id === state.activeId) ?? state.spaces[0]
}
