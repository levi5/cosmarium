import { _try } from 'funcio'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { IconName } from '../components/base/Icon'
import { DEFAULT_SPACE_ICON, SPACES_STORAGE_KEY } from '../constants/spaces'
import { STORAGE } from '../constants/storage'
import { isWithinAny, relocatedPath } from '../lib/entryPaths'
import { lastSegment } from '../lib/format'
import { newId } from '../lib/id'
import type { EntryKind } from '../types/explorer'

export type SpacePin = { path: string; name: string; kind?: EntryKind }
export type PinLocation = { spaceId: string; pin: SpacePin; index: number }

export type Space = {
  id: string
  name: string
  icon: IconName
  color: string | null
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
  updateSpace: (id: string, patch: Partial<Pick<Space, 'name' | 'icon' | 'color'>>) => void
  moveSpace: (id: string, targetId: string) => void
  pin: (item: SpacePin, spaceId?: string) => void
  unpin: (path: string, spaceId?: string) => void
  movePin: (from: string, to: string) => void
  removePinsUnder: (paths: string[]) => PinLocation[]
  restorePins: (entries: PinLocation[]) => void
  rememberPath: (path: string) => void
}

function isSpacePin(item: unknown): item is SpacePin {
  return Boolean(item) && typeof item === 'object' && 'path' in (item as object) && 'name' in (item as object)
}

function legacyPins(): SpacePin[] {
  return _try
    .sync<unknown>(() => JSON.parse(localStorage.getItem(STORAGE.quickAccess) || '[]'))
    .map((stored) => (Array.isArray(stored) ? stored.filter(isSpacePin) : []))
    .getOrElse<SpacePin[]>([])
}

export function createSpace(pins: SpacePin[] = []): Space {
  return { id: newId(), name: '', icon: DEFAULT_SPACE_ICON, color: null, pins, path: null }
}

function relocated(pin: SpacePin, from: string, to: string): SpacePin {
  if (pin.path === from) return { ...pin, path: to, name: lastSegment(to, pin.name) }
  const path = relocatedPath(pin.path, from, to)
  return path === pin.path ? pin : { ...pin, path }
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
      movePin: (from, to) =>
        set((state) => {
          if (!from || !to || from === to) return state
          return { spaces: state.spaces.map((space) => ({ ...space, pins: space.pins.map((pin) => relocated(pin, from, to)) })) }
        }),
      removePinsUnder: (paths) => {
        if (paths.length === 0) return []
        const removed: PinLocation[] = []
        for (const space of get().spaces) {
          space.pins.forEach((pin, index) => {
            if (isWithinAny(pin.path, paths)) removed.push({ spaceId: space.id, pin, index })
          })
        }
        if (removed.length === 0) return []
        set((state) => ({
          spaces: state.spaces.map((space) => ({ ...space, pins: space.pins.filter((pin) => !isWithinAny(pin.path, paths)) }))
        }))
        return removed
      },
      restorePins: (entries) => {
        if (entries.length === 0) return
        set((state) => ({
          spaces: state.spaces.map((space) => {
            const restored = entries.filter((entry) => entry.spaceId === space.id && !space.pins.some((pin) => pin.path === entry.pin.path))
            if (restored.length === 0) return space
            const pins = [...space.pins]
            for (const entry of [...restored].sort((left, right) => left.index - right.index)) {
              pins.splice(Math.min(entry.index, pins.length), 0, entry.pin)
            }
            return { ...space, pins }
          })
        }))
      },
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
