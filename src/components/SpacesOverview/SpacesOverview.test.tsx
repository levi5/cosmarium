import { readFileSync } from 'node:fs'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { PreferencesProvider } from '../../lib/preferences'
import { filesystem } from '../../services/tauri/filesystem'
import { initialSpaces, useSpaceStore } from '../../stores/spaceStore'
import { computedCssValue } from '../../test/css'
import { SpacesOverview } from '.'

const workspace = vi.hoisted(() => ({ navigateTo: vi.fn() }))
const dnd = vi.hoisted(() => ({ payload: { paths: ['/home/user/projects'], copy: false } }))
vi.mock('../../lib/files', () => ({ useFileWorkspace: () => workspace }))
vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }))
vi.mock('../../lib/dnd', () => ({ getDragPayload: () => dnd.payload, isInternalDrag: () => true }))
vi.mock('../../services/tauri/filesystem', () => ({
  filesystem: { listDirectory: vi.fn(), openWithDefault: vi.fn(), missingPaths: vi.fn(async () => []) }
}))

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

it('pins a dropped folder into the column that received it', async () => {
  vi.mocked(filesystem.listDirectory).mockResolvedValue([])
  const second = useSpaceStore.getState().addSpace()
  renderOverview()

  fireEvent.drop(screen.getByRole('button', { name: 'Espaço 2' }).closest('article') as HTMLElement)
  await waitFor(() =>
    expect(useSpaceStore.getState().spaces.find((space) => space.id === second)?.pins).toEqual([
      { path: '/home/user/projects', name: 'projects', kind: 'directory' }
    ])
  )
  expect(useSpaceStore.getState().spaces[0].pins).toEqual([])
})

it('pins a dropped file as a file so it opens with its application', async () => {
  vi.mocked(filesystem.listDirectory).mockRejectedValue('Not a directory')
  dnd.payload = { paths: ['/home/user/report.pdf'], copy: false }
  renderOverview()

  fireEvent.drop(screen.getByRole('button', { name: 'Espaço 1' }).closest('article') as HTMLElement)
  await waitFor(() => expect(useSpaceStore.getState().spaces[0].pins).toEqual([{ path: '/home/user/report.pdf', name: 'report.pdf', kind: 'file' }]))

  fireEvent.click(screen.getByRole('button', { name: /report.pdf/ }))
  await waitFor(() => expect(filesystem.openWithDefault).toHaveBeenCalledWith('/home/user/report.pdf'))
  expect(workspace.navigateTo).not.toHaveBeenCalled()
  dnd.payload = { paths: ['/home/user/projects'], copy: false }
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

it.each([
  ['dark', 'solid'],
  ['dark', 'mica'],
  ['dark', 'acrylic'],
  ['light', 'solid'],
  ['light', 'mica'],
  ['light', 'acrylic']
])('paints the panel with the chrome material for the %s theme and %s material', (theme, material) => {
  const styles = document.createElement('style')
  styles.textContent = [
    'src/global/tokens.css',
    'src/global/material.css',
    'src/global/material-light.css',
    'src/global/material-surfaces.css',
    'src/components/SpacesOverview/styles.css'
  ]
    .map((path) => readFileSync(path, 'utf8'))
    .join('\n')
  document.head.append(styles)
  try {
    const { container } = renderOverview()
    document.documentElement.dataset.theme = theme
    document.documentElement.dataset.material = material
    const overview = container.querySelector<HTMLElement>('.spaces-overview')
    if (!overview) throw new Error('Missing spaces overview')
    const expected = computedCssValue('background-color', material === 'solid' ? 'var(--surface)' : 'var(--mat-veil)')
    expect(expected).not.toBe('rgba(0, 0, 0, 0)')
    expect(getComputedStyle(overview).backgroundColor).toBe(expected)
    expect(getComputedStyle(overview).backdropFilter).toBe(
      material === 'solid' ? 'none' : computedCssValue('backdrop-filter', 'blur(var(--mat-blur)) saturate(var(--mat-sat))')
    )
  } finally {
    styles.remove()
    delete document.documentElement.dataset.theme
    delete document.documentElement.dataset.material
  }
})
