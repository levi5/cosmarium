import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { IconName } from '../components/base/Icon'
import { STORAGE, type StorageKey, writeStorage } from '../constants/storage'
import { useExternalRenames } from '../hooks/useExternalRenames'
import { activeSpace, type PinLocation, type SpacePin, useSpaceStore } from '../stores/spaceStore'
import { useUndoStore } from '../stores/undoStore'
import { isWithin, isWithinAny, relocatedPath } from './entryPaths'
import { compileFilter, type SectionFilter } from './sectionFilter'

export type Tag = { id: string; name: string; color: string; emoji: string; icon?: IconName }
export type MetadataBatch = {
  tagged: Record<string, string[]>
  pins: PinLocation[]
  sections: Array<{ sectionId: string; path: string }>
}

export const MAX_METADATA_BATCHES = 20

export function isEmptyBatch(batch: MetadataBatch): boolean {
  return Object.keys(batch.tagged).length === 0 && batch.pins.length === 0 && batch.sections.length === 0
}

export function splitBatch(batch: MetadataBatch, paths: readonly string[]): { taken: MetadataBatch; left: MetadataBatch } {
  const taken: MetadataBatch = { tagged: {}, pins: [], sections: [] }
  const left: MetadataBatch = { tagged: {}, pins: [], sections: [] }
  for (const [path, ids] of Object.entries(batch.tagged)) {
    if (isWithinAny(path, paths)) taken.tagged[path] = ids
    else left.tagged[path] = ids
  }
  for (const entry of batch.pins) (isWithinAny(entry.pin.path, paths) ? taken.pins : left.pins).push(entry)
  for (const entry of batch.sections) (isWithinAny(entry.path, paths) ? taken.sections : left.sections).push(entry)
  return { taken, left }
}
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
  return [...paths].filter(matches).sort((left, right) => left.localeCompare(right))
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
  archiveEntries: (paths: string[]) => void
  restoreArchivedEntries: (paths: string[]) => void
  restoreLastArchive: () => void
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
  const removePinsUnder = useSpaceStore((state) => state.removePinsUnder)
  const restorePins = useSpaceStore((state) => state.restorePins)
  const quickAccess = useMemo(() => activeSpace({ spaces, activeId: activeSpaceId }).pins, [spaces, activeSpaceId])
  const [hiddenQuickAccess, setHiddenQuickAccess] = useState<string[]>(() => read(STORAGE.hiddenQuickAccess, []))
  const [taggedPaths, setTaggedPaths] = useState<Record<string, string[]>>(() => read('cosmarium-tagged-paths', {}))
  const [archive, setArchive] = useState<MetadataBatch[]>(() => read<MetadataBatch[]>(STORAGE.recycledMetadata, []))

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
  usePersisted(STORAGE.recycledMetadata, archive)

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
  const applyBatch = useCallback(
    (batch: MetadataBatch) => {
      if (Object.keys(batch.tagged).length > 0)
        setTaggedPaths((current) => {
          const next = { ...current }
          for (const [path, ids] of Object.entries(batch.tagged)) next[path] = [...new Set([...(next[path] ?? []), ...ids])]
          return next
        })
      if (batch.sections.length > 0)
        setTagSections((current) =>
          current.map((section) => {
            const restored = batch.sections.filter((entry) => entry.sectionId === section.id).map((entry) => entry.path)
            return restored.length === 0 ? section : { ...section, paths: [...new Set([...(section.paths ?? []), ...restored])] }
          })
        )
      restorePins(batch.pins)
    },
    [restorePins]
  )
  const archiveEntries = useCallback<Organizer['archiveEntries']>(
    (paths) => {
      if (paths.length === 0) return
      const batch: MetadataBatch = { tagged: {}, pins: removePinsUnder(paths), sections: [] }
      setTaggedPaths((current) => {
        const next: Record<string, string[]> = {}
        for (const [path, ids] of Object.entries(current)) {
          if (isWithinAny(path, paths)) batch.tagged[path] = ids
          else next[path] = ids
        }
        return next
      })
      setTagSections((current) =>
        current.map((section) => {
          const kept = (section.paths ?? []).filter((path) => !isWithinAny(path, paths))
          if (kept.length === (section.paths ?? []).length) return section
          for (const path of section.paths ?? []) if (isWithinAny(path, paths)) batch.sections.push({ sectionId: section.id, path })
          return { ...section, paths: kept }
        })
      )
      setArchive((current) => (isEmptyBatch(batch) ? current : [...current, batch].slice(-MAX_METADATA_BATCHES)))
    },
    [removePinsUnder]
  )
  const restoreArchivedEntries = useCallback<Organizer['restoreArchivedEntries']>(
    (paths) => {
      if (paths.length === 0) return
      setArchive((current) => {
        const kept: MetadataBatch[] = []
        for (const batch of current) {
          const { taken, left } = splitBatch(batch, paths)
          if (!isEmptyBatch(taken)) applyBatch(taken)
          if (!isEmptyBatch(left)) kept.push(left)
        }
        return kept
      })
    },
    [applyBatch]
  )
  const restoreLastArchive = useCallback<Organizer['restoreLastArchive']>(() => {
    setArchive((current) => {
      const last = current[current.length - 1]
      if (last) applyBatch(last)
      return current.slice(0, -1)
    })
  }, [applyBatch])
  const relocateEntry = useCallback(
    (from: string, to: string) => {
      if (!from || !to || from === to) return
      movePin(from, to)
      setTagSections((current) =>
        current.map((section) => {
          const paths = section.paths ?? []
          if (!paths.some((path) => isWithin(path, from))) return section
          return { ...section, paths: [...new Set(paths.map((path) => relocatedPath(path, from, to)))] }
        })
      )
      setTaggedPaths((current) => {
        if (!Object.keys(current).some((path) => isWithin(path, from))) return current
        const next: Record<string, string[]> = {}
        for (const [path, ids] of Object.entries(current)) {
          const target = relocatedPath(path, from, to)
          next[target] = [...new Set([...(next[target] ?? []), ...ids])]
        }
        return next
      })
    },
    [movePin]
  )
  useExternalRenames(relocateEntry)
  const setUndoMetadata = useUndoStore((state) => state.setMetadata)
  useEffect(() => {
    setUndoMetadata({ relocateEntry, archiveEntries, restoreLastArchive })
    return () => setUndoMetadata(null)
  }, [setUndoMetadata, relocateEntry, archiveEntries, restoreLastArchive])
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
      archiveEntries,
      restoreArchivedEntries,
      restoreLastArchive,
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
      archiveEntries,
      restoreArchivedEntries,
      restoreLastArchive,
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
