import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { setDragPayload } from '../../lib/dnd'
import { PreferencesProvider } from '../../lib/preferences'
import { usePendingDropStore } from '../../stores/pendingDropStore'
import { Header } from '.'

const workspace = vi.hoisted(() => ({
  currentPath: '/home/user/Desktop/temp',
  locations: { home: '/home/user', desktop: '/home/user/Desktop', trash: '/home/user/.trash' },
  tabs: [{ id: 'tab-1', title: 'temp', path: '/home/user/Desktop/temp', history: ['/home/user/Desktop/temp'], historyIndex: 0 }],
  activeTabId: 'tab-1',
  goBack: vi.fn(),
  goForward: vi.fn(),
  goUp: vi.fn(async () => {}),
  refresh: vi.fn(async () => {}),
  navigateTo: vi.fn()
}))

vi.mock('../../lib/files', () => ({ useFileWorkspace: () => workspace }))
vi.mock('../../hooks/useShortcuts', () => ({ useShortcuts: () => {} }))
vi.mock('../TabStrip', () => ({ TabStrip: () => null }))
vi.mock('@tauri-apps/api/window', () => ({
  getCurrentWindow: () => ({ startDragging: async () => {}, minimize: async () => {}, toggleMaximize: async () => {}, close: async () => {} })
}))

function dataTransfer() {
  const store = new Map<string, string>()
  return {
    dropEffect: '',
    effectAllowed: '',
    get types() {
      return Array.from(store.keys())
    },
    setData: (type: string, value: string) => void store.set(type, value),
    getData: (type: string) => store.get(type) ?? ''
  }
}

function startDrag(paths: string[]) {
  const transfer = dataTransfer()
  setDragPayload({ ctrlKey: false, metaKey: false, dataTransfer: transfer } as never, paths)
  return transfer
}

function step(full: string) {
  const found = screen.getAllByTitle(full).find((node) => node.classList.contains('breadcrumb__step'))
  if (!found) throw new Error(`no breadcrumb step for ${full}`)
  return found
}

function renderHeader() {
  return render(
    <PreferencesProvider>
      <MemoryRouter>
        <Header />
      </MemoryRouter>
    </PreferencesProvider>
  )
}

beforeEach(() => {
  usePendingDropStore.setState({ drop: null, token: 0 })
})

afterEach(cleanup)

it('moves dragged entries into the breadcrumb segment they are dropped on', () => {
  renderHeader()
  const transfer = startDrag(['/home/user/Desktop/temp/notes.txt'])
  const target = step('/home/user/Desktop')
  fireEvent.dragOver(target, { dataTransfer: transfer })
  expect(target.className).toContain('is-drop-target')
  fireEvent.drop(target, { dataTransfer: transfer })
  expect(usePendingDropStore.getState().drop).toEqual({
    paths: ['/home/user/Desktop/temp/notes.txt'],
    dest: '/home/user/Desktop',
    cut: true
  })
})

it('copies instead of moving when the drag started with a modifier', () => {
  renderHeader()
  const transfer = dataTransfer()
  setDragPayload({ ctrlKey: true, metaKey: false, dataTransfer: transfer } as never, ['/home/user/Desktop/temp/notes.txt'])
  fireEvent.drop(step('/home/user/Desktop'), { dataTransfer: transfer })
  expect(usePendingDropStore.getState().drop?.cut).toBe(false)
})

it('accepts drops on the home button', () => {
  const { container } = renderHeader()
  const transfer = startDrag(['/home/user/Desktop/temp/notes.txt'])
  const home = container.querySelector('.breadcrumb__home')
  if (!home) throw new Error('no home button')
  fireEvent.drop(home, { dataTransfer: transfer })
  expect(usePendingDropStore.getState().drop?.dest).toBe('/home/user')
})

it('ignores drops on the current folder and on a dragged folder itself', () => {
  renderHeader()
  const current = startDrag(['/home/user/Desktop/temp/notes.txt'])
  fireEvent.drop(step('/home/user/Desktop/temp'), { dataTransfer: current })
  expect(usePendingDropStore.getState().drop).toBeNull()
  const self = startDrag(['/home/user/Desktop'])
  fireEvent.drop(step('/home/user/Desktop'), { dataTransfer: self })
  expect(usePendingDropStore.getState().drop).toBeNull()
})

it('marks navigable segments as native drop targets but leaves the current one out', () => {
  renderHeader()
  expect(step('/home/user/Desktop').getAttribute('data-native-drop-path')).toBe('/home/user/Desktop')
  expect(step('/home/user/Desktop/temp').hasAttribute('data-native-drop-path')).toBe(false)
})
