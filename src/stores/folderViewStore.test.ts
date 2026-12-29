import { beforeEach, describe, expect, it } from 'vitest'
import { effectiveFolderView, FOLDER_VIEW_LIMIT, forgetFolder, rememberFolder, useFolderViewStore } from './folderViewStore'

const empty = { folders: {}, order: [] }

describe('folder views', () => {
  beforeEach(() => useFolderViewStore.setState({ folders: {}, order: [] }))

  it('merges settings for the same folder instead of replacing them', () => {
    const first = rememberFolder(empty, '/photos', { view: 'grid' })
    const second = rememberFolder(first, '/photos', { sortKey: 'modified' })
    expect(second.folders['/photos']).toEqual({ view: 'grid', sortKey: 'modified' })
    expect(second.order).toEqual(['/photos'])
  })

  it('drops the least recently used folders past the limit', () => {
    let state = empty as ReturnType<typeof rememberFolder>
    for (let index = 0; index <= FOLDER_VIEW_LIMIT; index++) state = rememberFolder(state, `/folder-${index}`, { view: 'list' })
    expect(state.order).toHaveLength(FOLDER_VIEW_LIMIT)
    expect(Object.keys(state.folders)).toHaveLength(FOLDER_VIEW_LIMIT)
    expect(state.folders['/folder-0']).toBeUndefined()
    expect(state.folders[`/folder-${FOLDER_VIEW_LIMIT}`]).toEqual({ view: 'list' })
  })

  it('refreshes recency when a folder is set again', () => {
    const first = rememberFolder(rememberFolder(empty, '/a', { view: 'grid' }), '/b', { view: 'list' })
    expect(rememberFolder(first, '/a', { view: 'details' }).order).toEqual(['/b', '/a'])
  })

  it('ignores empty paths and unknown folders', () => {
    expect(rememberFolder(empty, '', { view: 'grid' })).toBe(empty)
    expect(forgetFolder(empty, '/missing')).toBe(empty)
  })

  it('forgets one folder and all of them', () => {
    const store = useFolderViewStore.getState()
    store.remember('/a', { view: 'grid' })
    store.remember('/b', { view: 'list' })
    useFolderViewStore.getState().forget('/a')
    expect(useFolderViewStore.getState().folders).toEqual({ '/b': { view: 'list' } })
    useFolderViewStore.getState().forgetAll()
    expect(useFolderViewStore.getState().order).toEqual([])
  })

  it('falls back to the global defaults for anything the folder does not override', () => {
    const defaults = { view: 'list', sortKey: 'name', sortDirection: 'asc' } as const
    expect(effectiveFolderView(defaults)).toEqual(defaults)
    expect(effectiveFolderView(defaults, { view: 'grid' })).toEqual({ view: 'grid', sortKey: 'name', sortDirection: 'asc' })
    expect(effectiveFolderView(defaults, { sortKey: 'size', sortDirection: 'desc' })).toEqual({ view: 'list', sortKey: 'size', sortDirection: 'desc' })
  })
})
