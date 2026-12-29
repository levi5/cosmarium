import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { createTranslator } from '../../lib/i18n'
import type { FileEntry } from '../../types/explorer'
import { BrowserMenus } from './BrowserMenus'
import type { FileBrowserController } from './useFileBrowser'

afterEach(cleanup)

function controller(kind: FileEntry['kind'], detailsPane = false, compact = false, name = 'item') {
  const entry = { path: `/docs/${name}`, name, kind }
  return {
    compact,
    menu: { entry, anchorX: 0, anchorY: 0 },
    targetsFor: () => [entry],
    compress: vi.fn(async () => undefined),
    extract: vi.fn(async () => undefined),
    backgroundMenu: null,
    translate: createTranslator('en'),
    workspace: { currentPath: '/docs', refresh: vi.fn() },
    clipboard: { paths: [] },
    preferences: { language: 'en' },
    actions: {},
    inspection: {},
    transfers: {},
    detailsPane,
    setDetailsPane: vi.fn(),
    setMenu: vi.fn()
  } as unknown as FileBrowserController
}

function backgroundController(compact = false) {
  return {
    ...controller('file', false, compact),
    menu: null,
    backgroundMenu: { anchorX: 0, anchorY: 0 },
    newEntry: vi.fn(),
    visibleEntries: [{ path: '/docs/item', name: 'item', kind: 'file' }],
    selected: [],
    selectAll: vi.fn(),
    invertSelection: vi.fn(),
    clearSelection: vi.fn(),
    compressCurrentFolder: vi.fn(async () => undefined),
    setBackgroundMenu: vi.fn(),
    organizer: {},
    setView: vi.fn()
  } as unknown as FileBrowserController
}

it.each([
  ['New folder', 'folder'],
  ['New file', 'file']
])('starts inline creation from the background menu with %s', (label, kind) => {
  const browser = backgroundController()
  render(<BrowserMenus browser={browser} />)
  fireEvent.click(screen.getByRole('menuitem', { name: label }))
  expect(browser.newEntry).toHaveBeenCalledWith(kind)
  expect(browser.setBackgroundMenu).toHaveBeenCalledWith(null)
})

it('hides creation from the background menu in compact recents, where there is no row to edit', () => {
  render(<BrowserMenus browser={backgroundController(true)} />)
  expect(screen.queryByRole('menuitem', { name: 'New folder' })).toBeNull()
  expect(screen.queryByRole('menuitem', { name: 'New file' })).toBeNull()
})

function openSubmenu(name: string) {
  fireEvent.click(screen.getByRole('menuitem', { name }))
}

it.each(['file', 'directory'] as const)('offers details inside more actions of the selected %s menu', (kind) => {
  const browser = controller(kind)
  render(<BrowserMenus browser={browser} />)
  openSubmenu('More actions')
  const toggle = screen.getByRole('menuitemcheckbox', { name: 'Show details pane' })
  expect(toggle.getAttribute('aria-checked')).toBe('false')
  fireEvent.click(toggle)
  expect(browser.setDetailsPane).toHaveBeenCalledWith(true)
  expect(browser.setMenu).toHaveBeenCalledWith(null)
})

it('allows hiding an already open details pane from the item menu', () => {
  const browser = controller('file', true)
  render(<BrowserMenus browser={browser} />)
  openSubmenu('More actions')
  const toggle = screen.getByRole('menuitemcheckbox', { name: 'Show details pane' })
  expect(toggle.getAttribute('aria-checked')).toBe('true')
  fireEvent.click(toggle)
  expect(browser.setDetailsPane).toHaveBeenCalledWith(false)
})

it('does not offer a nonfunctional details toggle in compact recents', () => {
  render(<BrowserMenus browser={controller('file', false, true)} />)
  openSubmenu('More actions')
  expect(screen.queryByRole('menuitemcheckbox', { name: 'Show details pane' })).toBeNull()
})

it('compresses the selection from the item menu in every supported format', () => {
  for (const [label, format] of [
    ['Compress to .zip', 'zip'],
    ['Compress to .tar.gz', 'tar.gz'],
    ['Compress to .tar', 'tar']
  ] as const) {
    const browser = controller('file')
    render(<BrowserMenus browser={browser} />)
    openSubmenu('Compress')
    fireEvent.click(screen.getByRole('menuitem', { name: label }))
    expect(browser.compress).toHaveBeenCalledWith([{ path: '/docs/item', name: 'item', kind: 'file' }], format)
    expect(browser.setMenu).toHaveBeenCalledWith(null)
    cleanup()
  }
})

it('returns from a submenu to the first level actions', () => {
  render(<BrowserMenus browser={controller('file')} />)
  openSubmenu('Compress')
  expect(screen.getByRole('menuitem', { name: 'Compress to .zip' })).toBeTruthy()
  fireEvent.click(screen.getByRole('menuitem', { name: 'Back' }))
  expect(screen.queryByRole('menuitem', { name: 'Compress to .zip' })).toBeNull()
  expect(screen.getByRole('menuitem', { name: 'Cut' })).toBeTruthy()
})

it('offers extraction only for archives the backend can open', () => {
  const archive = controller('file', false, false, 'bundle.tar.gz')
  render(<BrowserMenus browser={archive} />)
  fireEvent.click(screen.getByRole('menuitem', { name: 'Extract here' }))
  expect(archive.extract).toHaveBeenCalledWith({ path: '/docs/bundle.tar.gz', name: 'bundle.tar.gz', kind: 'file' })
  cleanup()

  render(<BrowserMenus browser={controller('file', false, false, 'notes.txt')} />)
  expect(screen.queryByRole('menuitem', { name: 'Extract here' })).toBeNull()
  cleanup()

  render(<BrowserMenus browser={controller('directory', false, false, 'bundle.zip')} />)
  expect(screen.queryByRole('menuitem', { name: 'Extract here' })).toBeNull()
})

it('offers selection commands and compressing the current folder in the background menu', () => {
  const browser = backgroundController()
  render(<BrowserMenus browser={browser} />)

  fireEvent.click(screen.getByRole('menuitem', { name: 'Select all' }))
  expect(browser.selectAll).toHaveBeenCalledOnce()

  fireEvent.click(screen.getByRole('menuitem', { name: 'Invert selection' }))
  expect(browser.invertSelection).toHaveBeenCalledOnce()

  fireEvent.click(screen.getByRole('menuitem', { name: 'Compress this folder' }))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Compress to .tar.gz' }))
  expect(browser.compressCurrentFolder).toHaveBeenCalledWith('tar.gz')
  expect(browser.setBackgroundMenu).toHaveBeenCalledWith(null)
})

it('keeps clearing disabled while nothing is selected', () => {
  render(<BrowserMenus browser={backgroundController()} />)
  expect((screen.getByRole('button', { name: 'Clear selection' }) as HTMLButtonElement).disabled).toBe(true)
})

it('clears the selection when there is one', () => {
  const browser = { ...backgroundController(), selected: ['/docs/item'] } as unknown as FileBrowserController
  render(<BrowserMenus browser={browser} />)
  fireEvent.click(screen.getByRole('menuitem', { name: 'Clear selection' }))
  expect(browser.clearSelection).toHaveBeenCalledOnce()
})
