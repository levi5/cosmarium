import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { initialSpaces, useSpaceStore } from '../stores/spaceStore'
import { useSpaceNavigation } from './useSpaceNavigation'

const workspace = vi.hoisted(() => ({ currentPath: '/home/user', locations: { home: '/home/user' }, navigateTo: vi.fn() }))
const router = vi.hoisted(() => ({ navigate: vi.fn() }))
vi.mock('../lib/files', () => ({ useFileWorkspace: () => workspace }))
vi.mock('react-router-dom', () => ({ useNavigate: () => router.navigate }))

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  workspace.currentPath = '/home/user'
  useSpaceStore.setState({ ...initialSpaces(), overviewOpen: false })
})
afterEach(cleanup)

it('remembers the folder of each space and restores it when switching back', () => {
  const first = useSpaceStore.getState().activeId
  const { rerender } = renderHook(() => useSpaceNavigation())
  expect(useSpaceStore.getState().spaces[0].path).toBe('/home/user')

  const second = useSpaceStore.getState().addSpace()
  act(() => useSpaceStore.getState().setActive(second))
  rerender()
  expect(workspace.navigateTo).toHaveBeenLastCalledWith('/home/user')

  workspace.currentPath = '/home/user/music'
  rerender()
  expect(useSpaceStore.getState().spaces.find((space) => space.id === second)?.path).toBe('/home/user/music')

  act(() => useSpaceStore.getState().setActive(first))
  rerender()
  expect(workspace.navigateTo).toHaveBeenLastCalledWith('/home/user')
  expect(useSpaceStore.getState().spaces.find((space) => space.id === first)?.path).toBe('/home/user')
})

it('returns to the file list when the space changes from another page', () => {
  renderHook(() => useSpaceNavigation())
  const second = useSpaceStore.getState().addSpace()
  act(() => useSpaceStore.getState().setActive(second))
  expect(router.navigate).toHaveBeenCalledWith('/')
})
