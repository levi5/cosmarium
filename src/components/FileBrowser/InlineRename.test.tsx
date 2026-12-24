import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { FileEntry } from '../../types/explorer'
import { type FileRowModel, FileTable } from './FileTable'
import type { InlineRenameState } from './InlineRename'

vi.mock('../FileIcon', () => ({ FileIcon: () => null }))

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const entry = (name: string, kind: 'directory' | 'file' = 'file'): FileEntry => ({
  name,
  path: `/files/${name}`,
  kind,
  size: 1,
  modified: null,
  accessed: null,
  hidden: false
})
const rows: FileRowModel[] = ['note.txt', 'taken.txt'].map((name) => ({ entry: entry(name), tags: [], isSelected: false, isActive: false }))

const tableProps = {
  rows,
  view: 'list' as const,
  iconSize: 'small' as const,
  language: 'en',
  labels: { name: 'Name', modified: 'Modified', accessed: 'Accessed', type: 'Type', size: 'Size', file: 'File', fileType: '{ext} file' },
  folderLabel: 'Folder',
  showSize: true,
  folderSizes: {},
  currentPath: '/files',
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

function renderEditor(overrides: Partial<InlineRenameState> = {}) {
  const state: InlineRenameState = {
    path: '/files/note.txt',
    value: 'note.txt',
    busy: false,
    error: null,
    labels: { field: 'Name', invalid: 'Names cannot contain “/”.', duplicate: 'An item with that name already exists in this folder.' },
    onChange: vi.fn(),
    onSubmit: vi.fn(),
    onCancel: vi.fn(),
    ...overrides
  }
  const view = render(<FileTable {...tableProps} rename={state} />)
  const input = screen.getByRole('textbox', { name: 'Name' }) as HTMLTextAreaElement
  return { state, input, rerender: (next: Partial<InlineRenameState>) => view.rerender(<FileTable {...tableProps} rename={{ ...state, ...next }} />) }
}

it('focuses the editor and preselects the name without its extension', () => {
  const { input } = renderEditor()
  expect(document.activeElement).toBe(input)
  expect(input.selectionStart).toBe(0)
  expect(input.selectionEnd).toBe('note'.length)
})

it.each([
  ['archive.tar.gz', 'file' as const, 'archive.tar'.length],
  ['.env', 'file' as const, '.env'.length],
  ['Makefile', 'file' as const, 'Makefile'.length],
  ['Livros 📚', 'directory' as const, 'Livros 📚'.length],
  ['project.v1.2', 'directory' as const, 'project.v1.2'.length]
])('preselects %s as the editable part', (name, kind, selectionEnd) => {
  const row: FileRowModel = { entry: entry(name, kind), tags: [], isSelected: false, isActive: false }
  render(
    <FileTable
      {...tableProps}
      rows={[row]}
      rename={{
        path: row.entry.path,
        value: name,
        busy: false,
        error: null,
        labels: { field: 'Name', invalid: 'invalid', duplicate: 'duplicate' },
        onChange: vi.fn(),
        onSubmit: vi.fn(),
        onCancel: vi.fn()
      }}
    />
  )
  const input = screen.getByRole('textbox', { name: 'Name' }) as HTMLTextAreaElement
  expect(input.selectionStart).toBe(0)
  expect(input.selectionEnd).toBe(selectionEnd)
})

it('keeps the whole name reachable: one scrollable line in list view, wrapped in grid view', () => {
  const longName = `${'nome-bem-comprido-'.repeat(5)}final.txt`
  const row: FileRowModel = { entry: entry(longName), tags: [], isSelected: false, isActive: false }
  const state: InlineRenameState = {
    path: row.entry.path,
    value: longName,
    busy: false,
    error: null,
    labels: { field: 'Name', invalid: 'invalid', duplicate: 'duplicate' },
    onChange: vi.fn(),
    onSubmit: vi.fn(),
    onCancel: vi.fn()
  }
  const { rerender } = render(<FileTable {...tableProps} rows={[row]} rename={state} />)
  const list = screen.getByRole('textbox', { name: 'Name' })
  expect(list.getAttribute('wrap')).toBe('off')
  expect(list.getAttribute('title')).toBe(longName)
  expect((list as HTMLTextAreaElement).value).toBe(longName)
  expect(document.querySelector('.file-row.is-renaming')).not.toBeNull()

  rerender(<FileTable {...tableProps} rows={[row]} rename={state} view="grid" />)
  expect(screen.getByRole('textbox', { name: 'Name' }).getAttribute('wrap')).toBe('soft')
  expect(document.querySelector('.file-rename--wrap')).not.toBeNull()
})

it('drops line breaks pasted into the editor', () => {
  const { state, input } = renderEditor()
  fireEvent.change(input, { target: { value: 'two\nlines.txt' } })
  expect(state.onChange).toHaveBeenCalledWith('two lines.txt')
})

it('submits the trimmed name with Enter', () => {
  const { state, input, rerender } = renderEditor()
  fireEvent.change(input, { target: { value: ' report.txt ' } })
  expect(state.onChange).toHaveBeenCalledWith(' report.txt ')
  rerender({ value: ' report.txt ' })
  fireEvent.keyDown(screen.getByRole('textbox', { name: 'Name' }), { key: 'Enter' })
  expect(state.onSubmit).toHaveBeenCalledWith('report.txt')
})

it('cancels with Escape and when the name is unchanged', () => {
  const { state, input } = renderEditor()
  fireEvent.keyDown(input, { key: 'Escape' })
  expect(state.onCancel).toHaveBeenCalledTimes(1)
  fireEvent.keyDown(input, { key: 'Enter' })
  expect(state.onCancel).toHaveBeenCalledTimes(2)
  expect(state.onSubmit).not.toHaveBeenCalled()
})

it.each([
  ['taken.txt', 'An item with that name already exists in this folder.'],
  ['sub/name.txt', 'Names cannot contain “/”.'],
  ['   ', null]
])('refuses to submit %s and keeps editing', (value, message) => {
  const { state } = renderEditor({ value })
  fireEvent.keyDown(screen.getByRole('textbox', { name: 'Name' }), { key: 'Enter' })
  expect(state.onSubmit).not.toHaveBeenCalled()
  expect(state.onCancel).not.toHaveBeenCalled()
  if (message) expect(screen.getByRole('alert').textContent).toBe(message)
  else expect(screen.queryByRole('alert')).toBeNull()
})

it('shows a rejected rename and leaves the editor open', () => {
  renderEditor({ value: 'renamed.txt', error: 'Permission denied' })
  expect(screen.getByRole('alert').textContent).toBe('Permission denied')
  expect(screen.getByRole('textbox', { name: 'Name' })).toBeTruthy()
})

it('commits a valid name on blur and cancels an invalid one', () => {
  const valid = renderEditor({ value: 'renamed.txt' })
  fireEvent.blur(valid.input)
  expect(valid.state.onSubmit).toHaveBeenCalledWith('renamed.txt')
  cleanup()
  const invalid = renderEditor({ value: 'taken.txt' })
  fireEvent.blur(invalid.input)
  expect(invalid.state.onSubmit).not.toHaveBeenCalled()
  expect(invalid.state.onCancel).toHaveBeenCalledTimes(1)
  cleanup()
  const empty = renderEditor({ value: '' })
  fireEvent.blur(empty.input)
  expect(empty.state.onSubmit).not.toHaveBeenCalled()
  expect(empty.state.onCancel).toHaveBeenCalledTimes(1)
})

it('ignores input while the rename is running', () => {
  const { state, input } = renderEditor({ value: 'renamed.txt', busy: true })
  expect(input.disabled).toBe(true)
  fireEvent.keyDown(input, { key: 'Enter' })
  fireEvent.blur(input)
  expect(state.onSubmit).not.toHaveBeenCalled()
  expect(state.onCancel).not.toHaveBeenCalled()
})

it('keeps list navigation and row activation out of the editor', () => {
  const { input } = renderEditor()
  fireEvent.keyDown(input, { key: 'ArrowDown' })
  fireEvent.keyDown(input, { key: 'Enter' })
  expect(tableProps.onSelectPaths).not.toHaveBeenCalled()
  expect(tableProps.onOpen).not.toHaveBeenCalled()
})

it('stops a row click inside the editor from changing the selection', () => {
  const { input } = renderEditor()
  fireEvent.click(input)
  fireEvent.doubleClick(input)
  expect(tableProps.onSelect).not.toHaveBeenCalled()
  expect(tableProps.onOpen).not.toHaveBeenCalled()
})

it.each(['list', 'grid'] as const)('strips the selection and active classes from the edited row in %s view', (view) => {
  const selectedRows: FileRowModel[] = rows.map((row) => ({ ...row, isSelected: true, isActive: true }))
  render(
    <FileTable
      {...tableProps}
      view={view}
      rows={selectedRows}
      rename={{
        path: '/files/note.txt',
        value: 'note.txt',
        busy: false,
        error: null,
        labels: { field: 'Name', invalid: 'invalid', duplicate: 'duplicate' },
        onChange: vi.fn(),
        onSubmit: vi.fn(),
        onCancel: vi.fn()
      }}
    />
  )
  const [editing, other] = Array.from(document.querySelectorAll('[role="option"]'))
  expect(editing?.className).toContain('is-renaming')
  expect(editing?.className).not.toContain('is-selected')
  expect(editing?.className).not.toContain('is-active')
  expect(editing?.getAttribute('aria-selected')).toBe('true')
  expect(other?.className).toContain('is-selected')
})

it('leaves the edited row undraggable while the other rows stay draggable', () => {
  renderEditor()
  const [editing, other] = Array.from(document.querySelectorAll('[role="option"]'))
  expect(editing?.getAttribute('draggable')).toBe('false')
  expect(other?.getAttribute('draggable')).toBe('true')
})
