import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { PreferencesProvider } from '../../lib/preferences'
import { initialSpaces, useSpaceStore } from '../../stores/spaceStore'
import { SpacesOverview } from '.'

const workspace = vi.hoisted(() => ({ navigateTo: vi.fn() }))
const dnd = vi.hoisted(() => ({ payload: { paths: ['/home/user/projects'], copy: false } }))
vi.mock('../../lib/files', () => ({ useFileWorkspace: () => workspace }))
vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }))
vi.mock('../../lib/dnd', () => ({ getDragPayload: () => dnd.payload, isInternalDrag: () => true }))

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  useSpaceStore.setState({ ...initialSpaces(), overviewOpen: true })
})
afterEach(cleanup)

const renderOverview = () =>
  render(
    <PreferencesProvider>
      <SpacesOverview />
    </PreferencesProvider>
  )

it('pins the dropped paths into the column that received them', () => {
  const second = useSpaceStore.getState().addSpace()
  renderOverview()

  fireEvent.drop(screen.getByRole('button', { name: 'Espaço 2' }).closest('article') as HTMLElement)
  expect(useSpaceStore.getState().spaces.find((space) => space.id === second)?.pins).toEqual([{ path: '/home/user/projects', name: 'projects' }])
  expect(useSpaceStore.getState().spaces[0].pins).toEqual([])
})

it('activates a space and closes the overview when its column is chosen', () => {
  const second = useSpaceStore.getState().addSpace()
  useSpaceStore.getState().setActive(useSpaceStore.getState().spaces[0].id)
  renderOverview()

  fireEvent.click(screen.getByRole('button', { name: 'Espaço 2' }))
  expect(useSpaceStore.getState().activeId).toBe(second)
  expect(useSpaceStore.getState().overviewOpen).toBe(false)
})

it('renames a space without renaming the others', () => {
  useSpaceStore.getState().addSpace()
  renderOverview()

  fireEvent.click(screen.getAllByRole('button', { name: 'Renomear espaço' })[1])
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Trabalho' } })
  fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))

  expect(useSpaceStore.getState().spaces.map((space) => space.name)).toEqual(['', 'Trabalho'])
})
