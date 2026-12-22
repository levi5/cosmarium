import { beforeEach, describe, expect, it } from 'vitest'
import { activeSpace, initialSpaces, useSpaceStore } from './spaceStore'

const state = () => useSpaceStore.getState()

describe('spaces', () => {
  beforeEach(() => {
    localStorage.clear()
    useSpaceStore.setState({ ...initialSpaces(), overviewOpen: false })
  })

  it('cycles forward and backward wrapping around the list', () => {
    const first = state().activeId
    const second = state().addSpace()
    const third = state().addSpace()
    state().setActive(first)

    state().cycle(1)
    expect(state().activeId).toBe(second)
    state().cycle(1)
    expect(state().activeId).toBe(third)
    state().cycle(1)
    expect(state().activeId).toBe(first)
    state().cycle(-1)
    expect(state().activeId).toBe(third)
  })

  it('keeps the active space when there is nothing to cycle through', () => {
    const only = state().activeId
    state().cycle(1)
    expect(state().activeId).toBe(only)
  })

  it('pins and unpins per space without touching the others', () => {
    const first = state().activeId
    const second = state().addSpace()
    state().pin({ path: '/projects', name: 'projects' })
    state().pin({ path: '/projects', name: 'projects' })
    state().pin({ path: '/music', name: 'music' }, first)

    expect(state().spaces.find((space) => space.id === second)?.pins).toEqual([{ path: '/projects', name: 'projects' }])
    expect(state().spaces.find((space) => space.id === first)?.pins).toEqual([{ path: '/music', name: 'music' }])

    state().unpin('/projects')
    expect(activeSpace(state()).pins).toEqual([])
    expect(state().spaces.find((space) => space.id === first)?.pins).toHaveLength(1)
  })

  it('remembers the folder of the active space only', () => {
    const first = state().activeId
    state().rememberPath('/home/user/projects')
    const second = state().addSpace()
    state().rememberPath('/home/user/music')

    expect(state().spaces.find((space) => space.id === first)?.path).toBe('/home/user/projects')
    expect(state().spaces.find((space) => space.id === second)?.path).toBe('/home/user/music')
  })

  it('follows pinned items when they are renamed or moved, including their children', () => {
    state().pin({ path: '/home/user/old', name: 'old', kind: 'directory' })
    state().pin({ path: '/home/user/old/report.pdf', name: 'report.pdf', kind: 'file' })
    const other = state().addSpace()
    state().pin({ path: '/home/user/old', name: 'old', kind: 'directory' }, other)

    state().movePin('/home/user/old', '/home/user/new')

    expect(state().spaces[0].pins).toEqual([
      { path: '/home/user/new', name: 'new', kind: 'directory' },
      { path: '/home/user/new/report.pdf', name: 'report.pdf', kind: 'file' }
    ])
    expect(state().spaces[1].pins[0].path).toBe('/home/user/new')
  })

  it('leaves unrelated pins alone when a sibling with a shared prefix moves', () => {
    state().pin({ path: '/home/user/photos-2026', name: 'photos-2026', kind: 'directory' })
    state().movePin('/home/user/photos', '/home/user/pictures')
    expect(state().spaces[0].pins[0].path).toBe('/home/user/photos-2026')
  })

  it('keeps a space without colour until one is chosen', () => {
    const id = state().activeId
    expect(activeSpace(state()).color).toBeNull()
    state().updateSpace(id, { color: '#5ac8a8' })
    expect(activeSpace(state()).color).toBe('#5ac8a8')
    state().updateSpace(id, { color: null })
    expect(activeSpace(state()).color).toBeNull()
  })

  it('removes spaces unless it is the last one and reassigns the active space', () => {
    const first = state().activeId
    const second = state().addSpace()
    state().removeSpace(second)
    expect(state().spaces).toHaveLength(1)
    expect(state().activeId).toBe(first)

    state().removeSpace(first)
    expect(state().spaces).toHaveLength(1)
  })

  it('reorders spaces by dropping one over another', () => {
    const first = state().activeId
    const second = state().addSpace()
    const third = state().addSpace()

    state().moveSpace(third, first)
    expect(state().spaces.map((space) => space.id)).toEqual([third, first, second])
  })
})
