import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { STORAGE, writeStorage } from '../constants/storage'
import { activeSpace, type SpacePin, useSpaceStore } from '../stores/spaceStore'

export type Tag = { id: string; name: string; color: string; emoji: string }
export type QuickAccessItem = SpacePin
export type TagSection = { id: string; name: string; tagIds: string[] }

export function pathsForSection(section: TagSection, taggedPaths: Record<string, string[]>): string[] {
  return Object.keys(taggedPaths)
    .filter((path) => taggedPaths[path].some((id) => section.tagIds.includes(id)))
    .sort((a, b) => a.localeCompare(b))
}

type Organizer = {
  tags: Tag[]
  tagSections: TagSection[]
  saveTagSection: (section: Omit<TagSection, 'id'> & { id?: string }) => void
  removeTagSection: (id: string) => void
  quickAccess: QuickAccessItem[]
  hiddenQuickAccess: string[]
  taggedPaths: Record<string, string[]>
  createTag: (tag: Omit<Tag, 'id'>) => Tag
  updateTag: (tagId: string, patch: Partial<Omit<Tag, 'id'>>) => void
  assignTag: (path: string, tagId: string) => void
  unassignTag: (path: string, tagId: string) => void
  relocateEntry: (from: string, to: string) => void
  removeTag: (tagId: string) => void
  addQuickAccess: (item: QuickAccessItem) => void
  removeQuickAccess: (path: string) => void
}

const OrganizerContext = createContext<Organizer | null>(null)
const read = <T,>(key: string, fallback: T): T => {
  try {
    return JSON.parse(localStorage.getItem(key) || '') as T
  } catch {
    return fallback
  }
}

function newTagId(name: string): string {
  let unique: string
  try {
    unique = crypto.randomUUID()
  } catch {
    unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  }
  return `${unique}-${name}`
}

export function OrganizerProvider({ children }: { children: React.ReactNode }) {
  const [tags, setTags] = useState<Tag[]>(() => read('cosmarium-tags', []))
  const [tagSections, setTagSections] = useState<TagSection[]>(() => read(STORAGE.tagSections, []))
  const spaces = useSpaceStore((state) => state.spaces)
  const activeSpaceId = useSpaceStore((state) => state.activeId)
  const pin = useSpaceStore((state) => state.pin)
  const unpin = useSpaceStore((state) => state.unpin)
  const movePin = useSpaceStore((state) => state.movePin)
  const quickAccess = useMemo(() => activeSpace({ spaces, activeId: activeSpaceId }).pins, [spaces, activeSpaceId])
  const [hiddenQuickAccess, setHiddenQuickAccess] = useState<string[]>(() => read(STORAGE.hiddenQuickAccess, []))
  const [taggedPaths, setTaggedPaths] = useState<Record<string, string[]>>(() => read('cosmarium-tagged-paths', {}))

  useEffect(() => {
    writeStorage(STORAGE.tagSections, JSON.stringify(tagSections))
  }, [tagSections])
  useEffect(() => {
    writeStorage(STORAGE.tags, JSON.stringify(tags))
  }, [tags])
  useEffect(() => {
    writeStorage(STORAGE.hiddenQuickAccess, JSON.stringify(hiddenQuickAccess))
  }, [hiddenQuickAccess])
  useEffect(() => {
    writeStorage(STORAGE.taggedPaths, JSON.stringify(taggedPaths))
  }, [taggedPaths])

  const createTag = (tag: Omit<Tag, 'id'>) => {
    const next: Tag = { ...tag, id: newTagId(tag.name) }
    setTags((current) => [...current, next])
    return next
  }
  const updateTag: Organizer['updateTag'] = (tagId, patch) => setTags((current) => current.map((tag) => (tag.id === tagId ? { ...tag, ...patch } : tag)))
  const saveTagSection: Organizer['saveTagSection'] = (section) => {
    const name = section.name.trim()
    if (!name) return
    const next = { ...section, name, id: section.id || newTagId(name), tagIds: [...new Set(section.tagIds)].filter((id) => tags.some((tag) => tag.id === id)) }
    setTagSections((current) => (current.some((item) => item.id === next.id) ? current.map((item) => (item.id === next.id ? next : item)) : [...current, next]))
  }
  const removeTagSection = (id: string) => setTagSections((current) => current.filter((section) => section.id !== id))
  const assignTag = (path: string, tagId: string) => setTaggedPaths((current) => ({ ...current, [path]: [...new Set([...(current[path] || []), tagId])] }))
  const unassignTag = (path: string, tagId: string) =>
    setTaggedPaths((current) => {
      const next = (current[path] || []).filter((id) => id !== tagId)
      if (next.length === 0) {
        const { [path]: _removed, ...rest } = current
        return rest
      }
      return { ...current, [path]: next }
    })
  const relocateEntry = (from: string, to: string) => {
    movePin(from, to)
    setTaggedPaths((current) => {
      const moved = current[from]
      if (!moved || moved.length === 0 || from === to) return current
      const { [from]: _dropped, ...rest } = current
      const merged = [...new Set([...(rest[to] || []), ...moved])]
      return { ...rest, [to]: merged }
    })
  }
  const removeTag = (tagId: string) => {
    setTags((current) => current.filter((tag) => tag.id !== tagId))
    setTagSections((current) => current.map((section) => ({ ...section, tagIds: section.tagIds.filter((id) => id !== tagId) })))
    setTaggedPaths((current) => {
      const next: Record<string, string[]> = {}
      for (const [path, ids] of Object.entries(current)) {
        const kept = ids.filter((id) => id !== tagId)
        if (kept.length > 0) next[path] = kept
      }
      return next
    })
  }
  const addQuickAccess = (item: QuickAccessItem) => {
    setHiddenQuickAccess((current) => current.filter((path) => path !== item.path))
    pin(item)
  }
  const removeQuickAccess = (path: string) => {
    unpin(path)
    setHiddenQuickAccess((current) => (current.includes(path) ? current : [...current, path]))
  }

  return (
    <OrganizerContext.Provider
      value={{
        tags,
        tagSections,
        saveTagSection,
        removeTagSection,
        quickAccess,
        hiddenQuickAccess,
        taggedPaths,
        createTag,
        updateTag,
        assignTag,
        unassignTag,
        relocateEntry,
        removeTag,
        addQuickAccess,
        removeQuickAccess
      }}
    >
      {children}
    </OrganizerContext.Provider>
  )
}

export function useOrganizer() {
  const value = useContext(OrganizerContext)
  if (!value) throw new Error('useOrganizer must be used within OrganizerProvider')
  return value
}
