import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { IconName } from '../components/base/Icon'
import { STORAGE, type StorageKey, writeStorage } from '../constants/storage'
import { activeSpace, type SpacePin, useSpaceStore } from '../stores/spaceStore'
import { compileFilter, type SectionFilter } from './sectionFilter'

export type Tag = { id: string; name: string; color: string; emoji: string; icon?: IconName }
export type QuickAccessItem = SpacePin
export type TagSection = { id: string; name: string; tagIds: string[]; paths: string[]; filter?: SectionFilter; spaceId?: string }
export type TagIndex = Record<string, string[]>

function normalizeSection(section: TagSection): TagSection {
  return { ...section, tagIds: section.tagIds ?? [], paths: section.paths ?? [] }
}

export function buildTagIndex(taggedPaths: Record<string, string[]>): TagIndex {
  const index: TagIndex = {}
  for (const [path, tagIds] of Object.entries(taggedPaths)) {
    for (const tagId of tagIds) {
      const bucket = index[tagId]
      if (bucket) bucket.push(path)
      else index[tagId] = [path]
    }
  }
  return index
}

function taggedPathsOf(section: TagSection, index: TagIndex): Set<string> {
  const tagged = new Set<string>()
  for (const tagId of section.tagIds) {
    for (const path of index[tagId] ?? []) tagged.add(path)
  }
  return tagged
}

export function pathsForSection(section: TagSection, index: TagIndex): string[] {
  const matches = compileFilter(section.filter)
  if (!matches) return []
  const paths = taggedPathsOf(section, index)
  for (const path of section.paths ?? []) paths.add(path)
  return [...paths].filter(matches).sort((a, b) => a.localeCompare(b))
}

export function manualPathsForSection(section: TagSection, index: TagIndex): Set<string> {
  const tagged = taggedPathsOf(section, index)
  return new Set((section.paths ?? []).filter((path) => !tagged.has(path)))
}

export function sectionsForSpace(sections: TagSection[], spaceId: string): TagSection[] {
  return sections.filter((section) => !section.spaceId || section.spaceId === spaceId)
}

type Organizer = {
  tags: Tag[]
  tagSections: TagSection[]
  allTagSections: TagSection[]
  tagIndex: TagIndex
  activeSpaceId: string
  saveTagSection: (section: Omit<TagSection, 'id' | 'paths'> & { id?: string; paths?: string[] }) => void
  removeTagSection: (id: string) => void
  addToSection: (sectionId: string, paths: string[]) => void
  removeFromSection: (sectionId: string, path: string) => void
  quickAccess: QuickAccessItem[]
  hiddenQuickAccess: string[]
  taggedPaths: Record<string, string[]>
  createTag: (tag: Omit<Tag, 'id'>) => Tag
  updateTag: (tagId: string, patch: Partial<Omit<Tag, 'id'>>) => void
  assignTag: (path: string, tagId: string) => void
  unassignTag: (path: string, tagId: string) => void
  assignTagToPaths: (paths: string[], tagId: string) => void
  unassignTagFromPaths: (paths: string[], tagId: string) => void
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

function usePersisted(key: StorageKey, value: unknown) {
  const stored = useRef(false)
  useEffect(() => {
    if (!stored.current) {
      stored.current = true
      return
    }
    writeStorage(key, JSON.stringify(value))
  }, [key, value])
}

export function OrganizerProvider({ children }: { children: React.ReactNode }) {
  const [tags, setTags] = useState<Tag[]>(() => read('cosmarium-tags', []))
  const [allTagSections, setTagSections] = useState<TagSection[]>(() => read<TagSection[]>(STORAGE.tagSections, []).map(normalizeSection))
  const spaces = useSpaceStore((state) => state.spaces)
  const activeSpaceId = useSpaceStore((state) => state.activeId)
  const pin = useSpaceStore((state) => state.pin)
  const unpin = useSpaceStore((state) => state.unpin)
  const movePin = useSpaceStore((state) => state.movePin)
  const quickAccess = useMemo(() => activeSpace({ spaces, activeId: activeSpaceId }).pins, [spaces, activeSpaceId])
  const [hiddenQuickAccess, setHiddenQuickAccess] = useState<string[]>(() => read(STORAGE.hiddenQuickAccess, []))
  const [taggedPaths, setTaggedPaths] = useState<Record<string, string[]>>(() => read('cosmarium-tagged-paths', {}))

  const tagSections = useMemo(() => sectionsForSpace(allTagSections, activeSpaceId), [allTagSections, activeSpaceId])
  const tagIndex = useMemo(() => buildTagIndex(taggedPaths), [taggedPaths])

  useEffect(() => {
    setTagSections((current) => {
      const kept = current.filter((section) => !section.spaceId || spaces.some((space) => space.id === section.spaceId))
      return kept.length === current.length ? current : kept
    })
  }, [spaces])

  usePersisted(STORAGE.tagSections, allTagSections)
  usePersisted(STORAGE.tags, tags)
  usePersisted(STORAGE.hiddenQuickAccess, hiddenQuickAccess)
  usePersisted(STORAGE.taggedPaths, taggedPaths)

  const createTag = useCallback((tag: Omit<Tag, 'id'>) => {
    const next: Tag = { ...tag, id: newTagId(tag.name) }
    setTags((current) => [...current, next])
    return next
  }, [])
  const updateTag = useCallback<Organizer['updateTag']>(
    (tagId, patch) => setTags((current) => current.map((tag) => (tag.id === tagId ? { ...tag, ...patch } : tag))),
    []
  )
  const saveTagSection = useCallback<Organizer['saveTagSection']>(
    (section) => {
      const name = section.name.trim()
      if (!name) return
      const filter = section.filter?.value.trim() ? { ...section.filter, value: section.filter.value.trim() } : undefined
      const next: TagSection = {
        ...section,
        name,
        filter,
        id: section.id || newTagId(name),
        spaceId: 'spaceId' in section ? section.spaceId : activeSpaceId,
        tagIds: [...new Set(section.tagIds)].filter((id) => tags.some((tag) => tag.id === id)),
        paths: [...new Set(section.paths ?? [])]
      }
      setTagSections((current) =>
        current.some((item) => item.id === next.id) ? current.map((item) => (item.id === next.id ? next : item)) : [...current, next]
      )
    },
    [tags, activeSpaceId]
  )
  const removeTagSection = useCallback((id: string) => setTagSections((current) => current.filter((section) => section.id !== id)), [])
  const addToSection = useCallback<Organizer['addToSection']>(
    (sectionId, paths) =>
      setTagSections((current) =>
        current.map((section) => (section.id === sectionId ? { ...section, paths: [...new Set([...(section.paths ?? []), ...paths])] } : section))
      ),
    []
  )
  const removeFromSection = useCallback<Organizer['removeFromSection']>(
    (sectionId, path) =>
      setTagSections((current) =>
        current.map((section) => (section.id === sectionId ? { ...section, paths: (section.paths ?? []).filter((item) => item !== path) } : section))
      ),
    []
  )
  const assignTag = useCallback(
    (path: string, tagId: string) => setTaggedPaths((current) => ({ ...current, [path]: [...new Set([...(current[path] || []), tagId])] })),
    []
  )
  const unassignTag = useCallback((path: string, tagId: string) => {
    setTaggedPaths((current) => {
      const next = (current[path] || []).filter((id) => id !== tagId)
      if (next.length === 0) {
        const { [path]: _removed, ...rest } = current
        return rest
      }
      return { ...current, [path]: next }
    })
  }, [])
  const assignTagToPaths = useCallback<Organizer['assignTagToPaths']>((paths, tagId) => {
    if (paths.length === 0) return
    setTaggedPaths((current) => {
      const next = { ...current }
      for (const path of paths) next[path] = [...new Set([...(current[path] || []), tagId])]
      return next
    })
  }, [])
  const unassignTagFromPaths = useCallback<Organizer['unassignTagFromPaths']>((paths, tagId) => {
    if (paths.length === 0) return
    setTaggedPaths((current) => {
      const next = { ...current }
      for (const path of paths) {
        const kept = (current[path] || []).filter((id) => id !== tagId)
        if (kept.length === 0) delete next[path]
        else next[path] = kept
      }
      return next
    })
  }, [])
  const relocateEntry = useCallback(
    (from: string, to: string) => {
      movePin(from, to)
      if (from !== to)
        setTagSections((current) =>
          current.map((section) =>
            (section.paths ?? []).includes(from)
              ? { ...section, paths: [...new Set((section.paths ?? []).map((path) => (path === from ? to : path)))] }
              : section
          )
        )
      setTaggedPaths((current) => {
        const moved = current[from]
        if (!moved || moved.length === 0 || from === to) return current
        const { [from]: _dropped, ...rest } = current
        const merged = [...new Set([...(rest[to] || []), ...moved])]
        return { ...rest, [to]: merged }
      })
    },
    [movePin]
  )
  const removeTag = useCallback((tagId: string) => {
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
  }, [])
  const addQuickAccess = useCallback(
    (item: QuickAccessItem) => {
      setHiddenQuickAccess((current) => current.filter((path) => path !== item.path))
      pin(item)
    },
    [pin]
  )
  const removeQuickAccess = useCallback(
    (path: string) => {
      unpin(path)
      setHiddenQuickAccess((current) => (current.includes(path) ? current : [...current, path]))
    },
    [unpin]
  )

  const value = useMemo<Organizer>(
    () => ({
      tags,
      tagSections,
      allTagSections,
      tagIndex,
      activeSpaceId,
      saveTagSection,
      removeTagSection,
      addToSection,
      removeFromSection,
      quickAccess,
      hiddenQuickAccess,
      taggedPaths,
      createTag,
      updateTag,
      assignTag,
      unassignTag,
      assignTagToPaths,
      unassignTagFromPaths,
      relocateEntry,
      removeTag,
      addQuickAccess,
      removeQuickAccess
    }),
    [
      tags,
      tagSections,
      allTagSections,
      tagIndex,
      activeSpaceId,
      saveTagSection,
      removeTagSection,
      addToSection,
      removeFromSection,
      quickAccess,
      hiddenQuickAccess,
      taggedPaths,
      createTag,
      updateTag,
      assignTag,
      unassignTag,
      assignTagToPaths,
      unassignTagFromPaths,
      relocateEntry,
      removeTag,
      addQuickAccess,
      removeQuickAccess
    ]
  )

  return <OrganizerContext.Provider value={value}>{children}</OrganizerContext.Provider>
}

export function useOrganizer() {
  const value = useContext(OrganizerContext)
  if (!value) throw new Error('useOrganizer must be used within OrganizerProvider')
  return value
}
