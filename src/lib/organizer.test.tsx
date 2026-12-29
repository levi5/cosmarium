import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { STORAGE } from '../constants/storage'
import { initialSpaces, useSpaceStore } from '../stores/spaceStore'
import { buildTagIndex, manualPathsForSection, MAX_METADATA_BATCHES, OrganizerProvider, pathsForSection, useOrganizer } from './organizer'

describe('quick access pins', () => {
  beforeEach(() => {
    localStorage.clear()
    useSpaceStore.setState(initialSpaces())
  })
  afterEach(cleanup)

  it('persists unpinned default folders and restores them when pinned again', () => {
    const first = renderHook(() => useOrganizer(), { wrapper: OrganizerProvider })
    act(() => first.result.current.removeQuickAccess('/home/user/Downloads'))
    expect(JSON.parse(localStorage.getItem(STORAGE.hiddenQuickAccess) || '[]')).toEqual(['/home/user/Downloads'])
    first.unmount()

    const second = renderHook(() => useOrganizer(), { wrapper: OrganizerProvider })
    expect(second.result.current.hiddenQuickAccess).toContain('/home/user/Downloads')
    act(() => second.result.current.addQuickAccess({ path: '/home/user/Downloads', name: 'Downloads' }))
    expect(second.result.current.hiddenQuickAccess).toEqual([])
    expect(second.result.current.quickAccess).toEqual([{ path: '/home/user/Downloads', name: 'Downloads' }])
  })

  it('removes custom pinned folders', () => {
    const { result } = renderHook(() => useOrganizer(), { wrapper: OrganizerProvider })
    act(() => result.current.addQuickAccess({ path: '/projects', name: 'Projects' }))
    act(() => result.current.removeQuickAccess('/projects'))
    expect(result.current.quickAccess).toEqual([])
  })
})

describe('tag sections', () => {
  beforeEach(() => localStorage.clear())
  afterEach(cleanup)

  it('matches any selected tag without duplicating paths', () => {
    expect(
      pathsForSection(
        { id: 'section', name: 'Work', tagIds: ['a', 'b'], paths: [] },
        buildTagIndex({
          '/z.pdf': ['a', 'b'],
          '/a.txt': ['b'],
          '/other.txt': ['c']
        })
      )
    ).toEqual(['/a.txt', '/z.pdf'])
  })

  it('persists, edits and removes sections without removing files or tags', () => {
    const first = renderHook(() => useOrganizer(), { wrapper: OrganizerProvider })
    let tagId = ''
    act(() => {
      tagId = first.result.current.createTag({ name: 'Work', color: '#ffffff', emoji: '📁' }).id
    })
    act(() => {
      first.result.current.assignTag('/report.pdf', tagId)
      first.result.current.saveTagSection({ name: ' Work ', tagIds: [tagId, tagId, 'missing'] })
    })
    expect(first.result.current.tagSections[0].tagIds).toEqual([tagId])
    first.unmount()
    const { result } = renderHook(() => useOrganizer(), { wrapper: OrganizerProvider })
    const section = result.current.tagSections[0]
    expect(section.name).toBe('Work')
    expect(pathsForSection(section, result.current.tagIndex)).toEqual(['/report.pdf'])
    act(() => result.current.saveTagSection({ ...section, name: 'Reports' }))
    expect(result.current.tagSections).toHaveLength(1)
    expect(result.current.tagSections[0].name).toBe('Reports')
    act(() => result.current.removeTagSection(section.id))
    expect(result.current.tagSections).toEqual([])
    expect(result.current.taggedPaths['/report.pdf']).toEqual([tagId])
    expect(result.current.tags).toHaveLength(1)
  })

  it('updates section matches when tags are assigned, moved or removed', () => {
    const { result } = renderHook(() => useOrganizer(), { wrapper: OrganizerProvider })
    let tagId = ''
    act(() => {
      tagId = result.current.createTag({ name: 'Work', color: '#ffffff', emoji: '📁' }).id
    })
    act(() => result.current.saveTagSection({ name: 'Work', tagIds: [tagId] }))
    act(() => result.current.assignTag('/old.pdf', tagId))
    act(() => result.current.relocateEntry('/old.pdf', '/new.pdf'))
    expect(pathsForSection(result.current.tagSections[0], result.current.tagIndex)).toEqual(['/new.pdf'])
    act(() => result.current.unassignTag('/new.pdf', tagId))
    expect(pathsForSection(result.current.tagSections[0], result.current.tagIndex)).toEqual([])
    act(() => result.current.removeTag(tagId))
    expect(result.current.tagSections[0].tagIds).toEqual([])
  })

  it('keeps files and folders added by hand alongside the tagged ones', () => {
    const first = renderHook(() => useOrganizer(), { wrapper: OrganizerProvider })
    let tagId = ''
    act(() => {
      tagId = first.result.current.createTag({ name: 'Work', color: '#ffffff', emoji: '📁' }).id
    })
    act(() => {
      first.result.current.assignTag('/tagged.pdf', tagId)
      first.result.current.saveTagSection({ name: 'Work', tagIds: [tagId] })
    })
    const sectionId = first.result.current.tagSections[0].id
    act(() => first.result.current.addToSection(sectionId, ['/manual/folder', '/manual/folder', '/notes.txt']))
    expect(pathsForSection(first.result.current.tagSections[0], first.result.current.tagIndex)).toEqual(['/manual/folder', '/notes.txt', '/tagged.pdf'])
    expect([...manualPathsForSection(first.result.current.tagSections[0], first.result.current.tagIndex)]).toEqual(['/manual/folder', '/notes.txt'])

    act(() => first.result.current.relocateEntry('/notes.txt', '/renamed.txt'))
    expect(first.result.current.tagSections[0].paths).toEqual(['/manual/folder', '/renamed.txt'])
    first.unmount()

    const { result } = renderHook(() => useOrganizer(), { wrapper: OrganizerProvider })
    expect(result.current.tagSections[0].paths).toEqual(['/manual/folder', '/renamed.txt'])
    act(() => result.current.removeFromSection(result.current.tagSections[0].id, '/manual/folder'))
    expect(result.current.tagSections[0].paths).toEqual(['/renamed.txt'])
    expect(pathsForSection(result.current.tagSections[0], result.current.tagIndex)).toEqual(['/renamed.txt', '/tagged.pdf'])
  })

  it('narrows a section with its filter and reports a broken expression as no match', () => {
    const section = { id: 'section', name: 'Docs', tagIds: [], paths: ['/docs/report.pdf', '/docs/nota-12.txt', '/docs/readme.md'] }
    const index = {}
    expect(pathsForSection({ ...section, filter: { mode: 'text', value: 'NOTA' } }, index)).toEqual(['/docs/nota-12.txt'])
    expect(pathsForSection({ ...section, filter: { mode: 'glob', value: '*.pdf' } }, index)).toEqual(['/docs/report.pdf'])
    expect(pathsForSection({ ...section, filter: { mode: 'regex', value: '^nota-\\d+' } }, index)).toEqual(['/docs/nota-12.txt'])
    expect(pathsForSection({ ...section, filter: { mode: 'regex', value: '[' } }, index)).toEqual([])
    expect(pathsForSection({ ...section, filter: { mode: 'regex', value: '  ' } }, index)).toEqual(section.paths.slice().sort())
  })

  it('keeps a section in the space that created it and shares the ones marked for every space', () => {
    useSpaceStore.setState(initialSpaces())
    const firstSpace = useSpaceStore.getState().activeId
    const { result } = renderHook(() => useOrganizer(), { wrapper: OrganizerProvider })
    act(() => result.current.saveTagSection({ name: 'Local', tagIds: [] }))
    act(() => result.current.saveTagSection({ name: 'Everywhere', tagIds: [], spaceId: undefined }))
    expect(result.current.tagSections.map((section) => section.name)).toEqual(['Local', 'Everywhere'])
    expect(result.current.tagSections[0].spaceId).toBe(firstSpace)

    act(() => {
      useSpaceStore.getState().addSpace()
    })
    expect(result.current.tagSections.map((section) => section.name)).toEqual(['Everywhere'])
    act(() => result.current.saveTagSection({ name: 'Second', tagIds: [] }))
    expect(result.current.tagSections.map((section) => section.name)).toEqual(['Everywhere', 'Second'])

    act(() => useSpaceStore.getState().setActive(firstSpace))
    expect(result.current.tagSections.map((section) => section.name)).toEqual(['Local', 'Everywhere'])
    expect(result.current.allTagSections).toHaveLength(3)
  })

  it('drops the sections of a space that no longer exists', () => {
    useSpaceStore.setState(initialSpaces())
    const firstSpace = useSpaceStore.getState().activeId
    const { result } = renderHook(() => useOrganizer(), { wrapper: OrganizerProvider })
    act(() => result.current.saveTagSection({ name: 'Local', tagIds: [] }))
    act(() => result.current.saveTagSection({ name: 'Everywhere', tagIds: [], spaceId: undefined }))
    act(() => {
      useSpaceStore.getState().addSpace()
    })
    act(() => useSpaceStore.getState().removeSpace(firstSpace))
    expect(result.current.allTagSections.map((section) => section.name)).toEqual(['Everywhere'])
  })

  it('indexes tagged paths by tag instead of walking every path', () => {
    expect(buildTagIndex({ '/a.txt': ['work'], '/b.txt': ['work', 'home'], '/c.txt': [] })).toEqual({
      work: ['/a.txt', '/b.txt'],
      home: ['/b.txt']
    })
  })

  it('reads sections stored before manual paths existed', () => {
    localStorage.setItem(STORAGE.tagSections, JSON.stringify([{ id: 'legacy', name: 'Old', tagIds: [] }]))
    const { result } = renderHook(() => useOrganizer(), { wrapper: OrganizerProvider })
    expect(result.current.tagSections[0].paths).toEqual([])
    act(() => result.current.addToSection('legacy', ['/kept.txt']))
    expect(pathsForSection(result.current.tagSections[0], result.current.tagIndex)).toEqual(['/kept.txt'])
  })
})

describe('bulk tagging', () => {
  beforeEach(() => localStorage.clear())
  afterEach(cleanup)

  it('tags and untags many paths in a single update', () => {
    const { result } = renderHook(() => useOrganizer(), { wrapper: OrganizerProvider })
    let tagId = ''
    act(() => {
      tagId = result.current.createTag({ name: 'Work', color: '#ffffff', emoji: '📁' }).id
    })
    act(() => result.current.assignTagToPaths(['/a.txt', '/b.txt', '/a.txt'], tagId))
    expect(result.current.taggedPaths).toEqual({ '/a.txt': [tagId], '/b.txt': [tagId] })

    act(() => result.current.unassignTagFromPaths(['/a.txt', '/b.txt'], tagId))
    expect(result.current.taggedPaths).toEqual({})
  })

  it('keeps other tags when one is removed from a selection', () => {
    const { result } = renderHook(() => useOrganizer(), { wrapper: OrganizerProvider })
    let first = ''
    let second = ''
    act(() => {
      first = result.current.createTag({ name: 'Work', color: '#ffffff', emoji: '📁' }).id
      second = result.current.createTag({ name: 'Urgent', color: '#000000', emoji: '✦' }).id
    })
    act(() => result.current.assignTagToPaths(['/a.txt', '/b.txt'], first))
    act(() => result.current.assignTagToPaths(['/a.txt'], second))
    act(() => result.current.unassignTagFromPaths(['/a.txt', '/b.txt'], first))
    expect(result.current.taggedPaths).toEqual({ '/a.txt': [second] })
  })

  it('ignores empty selections', () => {
    const { result } = renderHook(() => useOrganizer(), { wrapper: OrganizerProvider })
    act(() => result.current.assignTagToPaths([], 'tag'))
    expect(result.current.taggedPaths).toEqual({})
  })
})

describe('metadata lifecycle', () => {
  beforeEach(() => {
    localStorage.clear()
    useSpaceStore.setState(initialSpaces())
  })
  afterEach(cleanup)

  function withTaggedTree() {
    const { result } = renderHook(() => useOrganizer(), { wrapper: OrganizerProvider })
    let tagId = ''
    act(() => {
      tagId = result.current.createTag({ name: 'Work', color: '#ffffff', emoji: '📁' }).id
    })
    act(() => {
      result.current.assignTagToPaths(['/docs', '/docs/report.pdf', '/keep.txt'], tagId)
      result.current.addQuickAccess({ path: '/docs/report.pdf', name: 'report.pdf', kind: 'file' })
      result.current.saveTagSection({ name: 'Manual', tagIds: [], paths: ['/docs/report.pdf', '/keep.txt'] })
    })
    return { result, tagId }
  }

  it('archives tags, pins and section items of a deleted folder, including its contents', () => {
    const { result, tagId } = withTaggedTree()
    act(() => result.current.archiveEntries(['/docs']))

    expect(result.current.taggedPaths).toEqual({ '/keep.txt': [tagId] })
    expect(result.current.quickAccess).toEqual([])
    expect(result.current.tagSections[0].paths).toEqual(['/keep.txt'])
  })

  it('brings the metadata back when the entry is restored from the trash', () => {
    const { result, tagId } = withTaggedTree()
    act(() => result.current.archiveEntries(['/docs']))
    act(() => result.current.restoreArchivedEntries(['/docs']))

    expect(result.current.taggedPaths).toEqual({ '/docs': [tagId], '/docs/report.pdf': [tagId], '/keep.txt': [tagId] })
    expect(result.current.quickAccess).toEqual([{ path: '/docs/report.pdf', name: 'report.pdf', kind: 'file' }])
    expect(result.current.tagSections[0].paths).toEqual(['/keep.txt', '/docs/report.pdf'])
  })

  it('undoes the last deletion without touching older ones', () => {
    const { result, tagId } = withTaggedTree()
    act(() => result.current.archiveEntries(['/keep.txt']))
    act(() => result.current.archiveEntries(['/docs']))
    act(() => result.current.restoreLastArchive())

    expect(result.current.taggedPaths).toEqual({ '/docs': [tagId], '/docs/report.pdf': [tagId] })

    act(() => result.current.restoreLastArchive())
    expect(result.current.taggedPaths['/keep.txt']).toEqual([tagId])
  })

  it('does not resurrect metadata for a new file created at a deleted path', () => {
    const { result } = withTaggedTree()
    act(() => result.current.archiveEntries(['/docs/report.pdf']))
    act(() => result.current.restoreArchivedEntries(['/unrelated.txt']))
    expect(result.current.taggedPaths['/docs/report.pdf']).toBeUndefined()
  })

  it('moves tags, pins and section items of a renamed folder along with its contents', () => {
    const { result, tagId } = withTaggedTree()
    act(() => result.current.relocateEntry('/docs', '/archive'))

    expect(result.current.taggedPaths).toEqual({ '/archive': [tagId], '/archive/report.pdf': [tagId], '/keep.txt': [tagId] })
    expect(result.current.quickAccess).toEqual([{ path: '/archive/report.pdf', name: 'report.pdf', kind: 'file' }])
    expect(result.current.tagSections[0].paths).toEqual(['/archive/report.pdf', '/keep.txt'])
  })

  it('keeps the archive bounded', () => {
    const { result } = renderHook(() => useOrganizer(), { wrapper: OrganizerProvider })
    let tagId = ''
    act(() => {
      tagId = result.current.createTag({ name: 'Work', color: '#ffffff', emoji: '📁' }).id
    })
    for (let index = 0; index <= MAX_METADATA_BATCHES; index++) {
      act(() => result.current.assignTag(`/file-${index}.txt`, tagId))
      act(() => result.current.archiveEntries([`/file-${index}.txt`]))
    }
    act(() => result.current.restoreArchivedEntries(['/file-0.txt']))
    expect(result.current.taggedPaths['/file-0.txt']).toBeUndefined()

    act(() => result.current.restoreArchivedEntries([`/file-${MAX_METADATA_BATCHES}.txt`]))
    expect(result.current.taggedPaths[`/file-${MAX_METADATA_BATCHES}.txt`]).toEqual([tagId])
  })
})
