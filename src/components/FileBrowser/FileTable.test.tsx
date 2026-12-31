import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { FileEntry } from '../../types/explorer'
import { type FileRowModel, FileTable } from './FileTable'

const painted = vi.hoisted(() => vi.fn<(path: string) => void>())
vi.mock('../FileIcon', () => ({
  FileIcon: ({ entry }: { entry: FileEntry }) => {
    painted(entry.path)
    return null
  }
}))

let resize: ResizeObserverCallback
beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: ResizeObserverCallback) {
        resize = callback
      }
      observe() {}
      disconnect() {}
    }
  )
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const rows: FileRowModel[] = Array.from({ length: 20000 }, (_, index) => ({
  entry: { path: `/large/${index}.txt`, name: `${index}.txt`, kind: 'file', size: 10, modified: null, accessed: null, hidden: false },
  tags: [],
  isSelected: false,
  isActive: false
}))

const props = {
  rows,
  iconSize: 'small' as const,
  language: 'en',
  labels: { name: 'Name', modified: 'Modified', accessed: 'Accessed', type: 'Type', size: 'Size', file: 'File', fileType: '{ext} file' },
  folderLabel: 'Folder',
  showSize: true,
  folderSizes: {},
  currentPath: '/large',
  selectedPaths: [],
  activePath: null,
  onDrop: vi.fn(),
  onSelect: vi.fn(),
  onSelectPaths: vi.fn(),
  onFocusEntry: vi.fn(),
  onOpen: vi.fn(),
  onContextMenu: vi.fn(),
  onUnassign: vi.fn(),
  onBackgroundMenu: vi.fn()
}

it.each(['list', 'details', 'compact'] as const)('keeps 20,000 entries bounded in %s view, including after scrolling and filtering', (view) => {
  const { container, getByRole, rerender } = render(<FileTable {...props} view={view} />)
  expect(container.querySelectorAll('[role="option"]').length).toBeLessThan(30)
  const list = getByRole('listbox')
  Object.defineProperty(list, 'clientHeight', { value: 420 })
  act(() => resize([], {} as ResizeObserver))
  list.scrollTop = 19000 * 42
  fireEvent.scroll(list)
  expect(container.querySelectorAll('[role="option"]').length).toBeLessThan(40)
  expect(Number(container.querySelector('[role="option"]')?.getAttribute('data-row-index'))).toBeGreaterThan(18000)

  rerender(<FileTable {...props} rows={rows.slice(0, 3)} view={view} />)
  expect(container.querySelectorAll('[role="option"]')).toHaveLength(3)
  expect(container.querySelector('[role="option"]')?.getAttribute('data-row-index')).toBe('0')
})

it('focuses the final entry after keyboard navigation scrolls a virtualized list', () => {
  const { getByRole, container } = render(<FileTable {...props} view="list" />)
  const list = getByRole('listbox')
  Object.defineProperty(list, 'clientHeight', { value: 420 })
  act(() => resize([], {} as ResizeObserver))
  fireEvent.keyDown(list, { key: 'End' })
  fireEvent.scroll(list)
  const last = container.querySelector('[data-row-index="19999"]')
  expect(last).not.toBeNull()
  expect(document.activeElement).toBe(last)
  expect(props.onSelectPaths).toHaveBeenCalledWith(['/large/19999.txt'])
})

it('virtualizes grid rows, remeasures columns and navigates to the last item', () => {
  const { container, getByRole, rerender } = render(<FileTable {...props} view="grid" iconSize="large" />)
  const list = getByRole('listbox')
  Object.defineProperty(list, 'clientHeight', { value: 420 })
  list.style.gridTemplateColumns = '120px 120px 120px 120px'
  act(() => resize([], {} as ResizeObserver))
  expect(container.querySelectorAll('[role="option"]').length).toBeLessThan(100)

  fireEvent.keyDown(list, { key: 'End' })
  fireEvent.scroll(list)
  const last = container.querySelector('[data-row-index="19999"]')
  expect(last).not.toBeNull()
  expect(document.activeElement).toBe(last)
  expect(list.scrollTop).toBeLessThan(20000 * 96)

  list.style.gridTemplateColumns = '120px 120px'
  act(() => resize([], {} as ResizeObserver))
  expect(container.querySelectorAll('[role="option"]').length).toBeLessThan(50)
  fireEvent.keyDown(list, { key: 'End' })
  fireEvent.scroll(list)
  expect(container.querySelector('[data-row-index="19999"]')).not.toBeNull()

  rerender(<FileTable {...props} rows={rows.slice(0, 3)} view="grid" />)
  expect(container.querySelectorAll('[role="option"]')).toHaveLength(3)
  expect(container.querySelector('[role="option"]')?.getAttribute('data-row-index')).toBe('0')
})

function transfer() {
  const data = new Map<string, string>()
  return {
    get types() {
      return [...data.keys()]
    },
    setData: (key: string, value: string) => void data.set(key, value),
    getData: (key: string) => data.get(key) ?? '',
    clearData: () => data.clear(),
    setDragImage: () => {},
    effectAllowed: 'none',
    dropEffect: 'none'
  }
}

const folderRows: FileRowModel[] = [
  {
    entry: { path: '/large/notes.txt', name: 'notes.txt', kind: 'file', size: 10, modified: null, accessed: null, hidden: false },
    tags: [],
    isSelected: false,
    isActive: false
  },
  {
    entry: { path: '/large/archive', name: 'archive', kind: 'directory', size: 0, modified: null, accessed: null, hidden: false },
    tags: [],
    isSelected: false,
    isActive: false
  }
]

it('moves a dragged entry into the folder row it is dropped on', () => {
  const onDrop = vi.fn()
  const { container } = render(<FileTable {...props} rows={folderRows} view="list" onDrop={onDrop} />)
  const [file, folder] = Array.from(container.querySelectorAll('[role="option"]'))
  const dataTransfer = transfer()

  fireEvent.dragStart(file, { dataTransfer })
  fireEvent.dragOver(folder, { dataTransfer })
  expect(folder.className).toContain('is-drop-target')

  fireEvent.drop(folder, { dataTransfer })
  expect(onDrop).toHaveBeenCalledWith(['/large/notes.txt'], '/large/archive', true)
  expect(folder.className).not.toContain('is-drop-target')
  fireEvent.dragEnd(file)
})

it('leaves untouched rows alone when the selection changes', () => {
  const { rerender } = render(<FileTable {...props} rows={folderRows} view="list" />)
  painted.mockClear()
  const selected = [{ ...folderRows[0], isSelected: true }, folderRows[1]]
  rerender(<FileTable {...props} rows={selected} view="list" selectedPaths={['/large/notes.txt']} />)
  expect(painted.mock.calls.map(([path]) => path)).toEqual(['/large/notes.txt'])
})

it('sorts by a column when its header is clicked, and flips direction on the active one', () => {
  const onSortColumn = vi.fn()
  const { getByRole, rerender } = render(<FileTable {...props} rows={folderRows} view="list" sortKey="name" sortDirection="asc" onSortColumn={onSortColumn} />)

  fireEvent.click(getByRole('button', { name: 'Name' }))
  expect(onSortColumn).toHaveBeenLastCalledWith('name', 'desc')

  fireEvent.click(getByRole('button', { name: 'Modified' }))
  expect(onSortColumn).toHaveBeenLastCalledWith('modified', 'desc')

  rerender(<FileTable {...props} rows={folderRows} view="list" sortKey="modified" sortDirection="desc" onSortColumn={onSortColumn} />)
  fireEvent.click(getByRole('button', { name: 'Modified' }))
  expect(onSortColumn).toHaveBeenLastCalledWith('modified', 'asc')
})

it('marks the column the listing is sorted by', () => {
  const { getByRole } = render(<FileTable {...props} rows={folderRows} view="list" sortKey="size" sortDirection="desc" onSortColumn={vi.fn()} />)

  expect(getByRole('button', { name: 'Size' }).getAttribute('aria-pressed')).toBe('true')
  expect(getByRole('button', { name: 'Name' }).getAttribute('aria-pressed')).toBe('false')
})

it('leaves headers inert when the listing cannot be re-sorted', () => {
  const { queryByRole } = render(<FileTable {...props} rows={folderRows} view="list" />)
  expect(queryByRole('button', { name: 'Name' })).toBeNull()
})
