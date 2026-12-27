import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { DragEvent } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { STORAGE } from '../../constants/storage'
import { clearDragPayload, setDragPayload } from '../../lib/dnd'
import { OrganizerProvider } from '../../lib/organizer'
import { PreferencesProvider } from '../../lib/preferences'
import { usePathAliasStore } from '../../stores/pathAliasStore'
import { initialSpaces, useSpaceStore } from '../../stores/spaceStore'
import { TaggedSections } from './TaggedSections'

beforeEach(() => {
  useSpaceStore.setState(initialSpaces())
  usePathAliasStore.setState({ aliases: {} })
})

afterEach(() => {
  cleanup()
  clearDragPayload()
  localStorage.clear()
})

function startDrag(paths: string[]) {
  const data = new Map<string, string>()
  const dataTransfer = {
    types: ['application/x-cosmarium'],
    effectAllowed: '',
    dropEffect: '',
    getData: (type: string) => data.get(type) ?? '',
    setData: (type: string, value: string) => data.set(type, value)
  }
  setDragPayload({ ctrlKey: false, metaKey: false, dataTransfer } as unknown as DragEvent, paths)
  return dataTransfer
}

function sectionHeading(name: string) {
  return screen.getByRole('button', { name })
}

function renderSections(onOpen = vi.fn()) {
  render(
    <PreferencesProvider>
      <OrganizerProvider>
        <TaggedSections onOpen={onOpen} />
      </OrganizerProvider>
    </PreferencesProvider>
  )
  return onOpen
}

it('creates a section inline without tags and keeps it until tags are chosen', () => {
  renderSections()
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar seção' }))
  const input = screen.getByRole('textbox', { name: 'Nome da seção' })
  fireEvent.change(input, { target: { value: '  Projetos  ' } })
  fireEvent.keyDown(input, { key: 'Enter' })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByRole('button', { name: 'Projetos (0)' })).toBeTruthy()
  expect(screen.getByText('Arraste arquivos ou pastas para cá, ou escolha etiquetas no ícone de ajustes.')).toBeTruthy()
  expect(JSON.parse(localStorage.getItem(STORAGE.tagSections) || '[]')[0].tagIds).toEqual([])
})

it('collects files and folders dropped on a section and lets them be removed one by one', () => {
  localStorage.setItem(STORAGE.tagSections, JSON.stringify([{ id: 'docs', name: 'Projetos', tagIds: [], paths: [] }]))
  const onOpen = renderSections()
  const dataTransfer = startDrag(['/projects/app', '/projects/notes.txt'])
  fireEvent.drop(sectionHeading('Projetos (0)'), { dataTransfer })
  expect(screen.getByRole('button', { name: 'Projetos (2)' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'notes.txt' }))
  expect(onOpen).toHaveBeenCalledWith('/projects/notes.txt')
  fireEvent.click(screen.getByRole('button', { name: 'Remover da seção: app' }))
  expect(screen.getByRole('button', { name: 'Projetos (1)' })).toBeTruthy()
  expect(JSON.parse(localStorage.getItem(STORAGE.tagSections) || '[]')[0].paths).toEqual(['/projects/notes.txt'])
})

it('does not offer removing an item a tag brings into the section', () => {
  localStorage.setItem(STORAGE.tags, JSON.stringify([{ id: 'work', name: 'Trabalho', color: '#ffffff', emoji: '📁' }]))
  localStorage.setItem(STORAGE.taggedPaths, JSON.stringify({ '/report.pdf': ['work'] }))
  localStorage.setItem(STORAGE.tagSections, JSON.stringify([{ id: 'docs', name: 'Projetos', tagIds: ['work'], paths: [] }]))
  renderSections()
  expect(screen.getByRole('button', { name: 'report.pdf' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: /Remover da seção/ })).toBeNull()
})

it('narrows a section by wildcard and refuses to save a broken regex', () => {
  localStorage.setItem(STORAGE.tagSections, JSON.stringify([{ id: 'docs', name: 'Projetos', tagIds: [], paths: ['/docs/report.pdf', '/docs/notes.txt'] }]))
  renderSections()
  fireEvent.click(screen.getByRole('button', { name: 'Editar seção: Projetos' }))
  fireEvent.change(screen.getByRole('combobox', { name: 'Tipo de filtro' }), { target: { value: 'regex' } })
  fireEvent.change(screen.getByRole('textbox', { name: 'Filtro da seção' }), { target: { value: '[' } })
  expect(screen.getByRole('alert').textContent).toBe('Expressão inválida.')
  expect((screen.getByRole('button', { name: 'Salvar' }) as HTMLButtonElement).disabled).toBe(true)
  fireEvent.change(screen.getByRole('combobox', { name: 'Tipo de filtro' }), { target: { value: 'glob' } })
  fireEvent.change(screen.getByRole('textbox', { name: 'Filtro da seção' }), { target: { value: '*.pdf' } })
  fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
  expect(screen.getByRole('button', { name: 'Projetos (1)' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'report.pdf' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'notes.txt' })).toBeNull()
  expect(JSON.parse(localStorage.getItem(STORAGE.tagSections) || '[]')[0].filter).toEqual({ mode: 'glob', value: '*.pdf' })
})

it('discards the inline draft on Escape and ignores a blank name', () => {
  renderSections()
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar seção' }))
  const input = screen.getByRole('textbox', { name: 'Nome da seção' })
  fireEvent.change(input, { target: { value: 'Temporária' } })
  fireEvent.keyDown(input, { key: 'Escape' })
  expect(screen.queryByRole('button', { name: /Temporária/ })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar seção' }))
  fireEvent.blur(screen.getByRole('textbox', { name: 'Nome da seção' }))
  expect(JSON.parse(localStorage.getItem(STORAGE.tagSections) || '[]')).toEqual([])
  expect(screen.getByRole('button', { name: 'Adicionar seção' })).toBeTruthy()
})

it('filters sections and their items with the inline search', () => {
  localStorage.setItem(
    STORAGE.tagSections,
    JSON.stringify([
      { id: 'docs', name: 'Projetos', tagIds: [], paths: ['/docs/relatório.pdf', '/docs/notes.txt'] },
      { id: 'media', name: 'Mídia', tagIds: [], paths: ['/media/clip.mp4'] },
      { id: 'misc', name: 'Outros', tagIds: [], paths: ['/misc/readme.md'] }
    ])
  )
  renderSections()
  const search = screen.getByRole('searchbox', { name: 'Buscar nas seções' })

  fireEvent.change(search, { target: { value: 'relatorio' } })
  expect(screen.getByRole('button', { name: 'relatório.pdf' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'notes.txt' })).toBeNull()
  expect(screen.queryByRole('button', { name: /Mídia/ })).toBeNull()

  fireEvent.change(search, { target: { value: 'midia' } })
  expect(screen.getByRole('button', { name: 'clip.mp4' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: /Projetos/ })).toBeNull()

  fireEvent.change(search, { target: { value: 'nada' } })
  expect(screen.getByText('Nenhuma seção ou item corresponde à busca.')).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Limpar pesquisa' }))
  expect(screen.getByRole('button', { name: 'notes.txt' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Mídia (1)' })).toBeTruthy()
})

it('hides the inline search while there are only a couple of sections', () => {
  localStorage.setItem(
    STORAGE.tagSections,
    JSON.stringify([
      { id: 'docs', name: 'Projetos', tagIds: [], paths: [] },
      { id: 'media', name: 'Mídia', tagIds: [], paths: [] }
    ])
  )
  renderSections()
  expect(screen.queryByRole('searchbox')).toBeNull()
})

it('renders only a window of a long section and follows its scroll', () => {
  const paths = Array.from({ length: 120 }, (_, index) => `/docs/file-${String(index).padStart(3, '0')}.txt`)
  localStorage.setItem(STORAGE.tagSections, JSON.stringify([{ id: 'docs', name: 'Projetos', tagIds: [], paths }]))
  renderSections()
  expect(screen.getByRole('button', { name: 'Projetos (120)' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'file-000.txt' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'file-100.txt' })).toBeNull()

  const list = document.querySelector('.nav-section__items--windowed') as HTMLElement
  expect(list).toBeTruthy()
  Object.defineProperty(list, 'scrollTop', { value: 3600, writable: true, configurable: true })
  fireEvent.scroll(list)
  expect(screen.getByRole('button', { name: 'file-119.txt' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'file-000.txt' })).toBeNull()
})

it('reaches items outside the rendered window with the keyboard', () => {
  const paths = Array.from({ length: 120 }, (_, index) => `/docs/file-${String(index).padStart(3, '0')}.txt`)
  localStorage.setItem(STORAGE.tagSections, JSON.stringify([{ id: 'docs', name: 'Projetos', tagIds: [], paths }]))
  renderSections()
  const list = document.querySelector('.nav-section__items--windowed') as HTMLElement
  Object.defineProperty(list, 'scrollTop', { value: 0, writable: true, configurable: true })

  const first = screen.getByRole('button', { name: 'file-000.txt' })
  first.focus()
  fireEvent.keyDown(first, { key: 'ArrowDown' })
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'file-001.txt' }))

  fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'End' })
  const last = screen.getByRole('button', { name: 'file-119.txt' })
  expect(document.activeElement).toBe(last)
  expect(screen.queryByRole('button', { name: 'file-000.txt' })).toBeNull()

  fireEvent.keyDown(last, { key: 'Home' })
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'file-000.txt' }))
})

it('keeps the section toggle working during a search and restores the collapsed state', () => {
  localStorage.setItem(
    STORAGE.tagSections,
    JSON.stringify([
      { id: 'docs', name: 'Projetos', tagIds: [], paths: ['/docs/notes.txt'] },
      { id: 'media', name: 'Mídia', tagIds: [], paths: ['/media/clip.mp4'] },
      { id: 'misc', name: 'Outros', tagIds: [], paths: ['/misc/readme.md'] }
    ])
  )
  renderSections()
  fireEvent.click(sectionHeading('Projetos (1)'))
  expect(screen.queryByRole('button', { name: 'notes.txt' })).toBeNull()

  const search = screen.getByRole('searchbox', { name: 'Buscar nas seções' })
  fireEvent.change(search, { target: { value: 'notes' } })
  const heading = sectionHeading('Projetos (1)')
  expect(heading.getAttribute('aria-expanded')).toBe('true')
  expect(screen.getByRole('button', { name: 'notes.txt' })).toBeTruthy()

  fireEvent.click(heading)
  expect(sectionHeading('Projetos (1)').getAttribute('aria-expanded')).toBe('false')
  expect(screen.queryByRole('button', { name: 'notes.txt' })).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: 'Limpar pesquisa' }))
  expect(sectionHeading('Projetos (1)').getAttribute('aria-expanded')).toBe('false')
  expect(screen.getByRole('button', { name: 'Mídia (1)' })).toBeTruthy()
})

it('keeps a new section in the active space and can widen it to every space', () => {
  useSpaceStore.setState(initialSpaces())
  const firstSpace = useSpaceStore.getState().activeId
  renderSections()
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar seção' }))
  const draft = screen.getByRole('textbox', { name: 'Nome da seção' })
  fireEvent.change(draft, { target: { value: 'Projetos' } })
  fireEvent.keyDown(draft, { key: 'Enter' })
  expect(JSON.parse(localStorage.getItem(STORAGE.tagSections) || '[]')[0].spaceId).toBe(firstSpace)

  act(() => {
    useSpaceStore.getState().addSpace()
  })
  expect(screen.queryByRole('button', { name: /Projetos/ })).toBeNull()

  act(() => useSpaceStore.getState().setActive(firstSpace))
  fireEvent.click(screen.getByRole('button', { name: 'Editar seção: Projetos' }))
  fireEvent.change(screen.getByRole('combobox', { name: 'Onde exibir' }), { target: { value: 'all' } })
  fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
  expect(JSON.parse(localStorage.getItem(STORAGE.tagSections) || '[]')[0].spaceId).toBeUndefined()

  act(() => useSpaceStore.getState().cycle(1))
  expect(screen.getByRole('button', { name: 'Projetos (0)' })).toBeTruthy()
})

it('creates a section from selected tags, opens its items and edits or removes only the section', () => {
  localStorage.setItem(
    STORAGE.tags,
    JSON.stringify([
      { id: 'work', name: 'Trabalho', color: '#ffffff', emoji: '📁' },
      { id: 'personal', name: 'Pessoal', color: '#ffffff', emoji: '⭐' }
    ])
  )
  localStorage.setItem(STORAGE.taggedPaths, JSON.stringify({ '/report.pdf': ['work'], '/photo.jpg': ['personal'] }))
  const onOpen = renderSections()
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar seção' }))
  const draft = screen.getByRole('textbox', { name: 'Nome da seção' })
  fireEvent.change(draft, { target: { value: 'Projetos' } })
  fireEvent.keyDown(draft, { key: 'Enter' })
  fireEvent.click(screen.getByRole('button', { name: 'Editar seção: Projetos' }))
  fireEvent.click(screen.getByRole('checkbox', { name: /Trabalho/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.queryByRole('button', { name: 'photo.jpg' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'report.pdf' }))
  expect(onOpen).toHaveBeenCalledWith('/report.pdf')
  fireEvent.click(screen.getByRole('button', { name: 'Projetos (1)' }))
  expect(screen.queryByRole('button', { name: 'report.pdf' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Editar seção: Projetos' }))
  fireEvent.click(screen.getByRole('checkbox', { name: /Pessoal/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
  expect(screen.getByRole('button', { name: 'Projetos (2)' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Editar seção: Projetos' }))
  fireEvent.click(screen.getByRole('button', { name: 'Remover seção' }))
  expect(screen.queryByRole('button', { name: /Projetos/ })).toBeNull()
  expect(JSON.parse(localStorage.getItem(STORAGE.taggedPaths) || '{}')).toEqual({ '/report.pdf': ['work'], '/photo.jpg': ['personal'] })
})

it('renames an item of a section inline with a nickname and keeps the real path', () => {
  localStorage.setItem(STORAGE.tagSections, JSON.stringify([{ id: 'docs', name: 'Projetos', tagIds: [], paths: ['/projects/app'] }]))
  const onOpen = renderSections()
  fireEvent.click(screen.getByRole('button', { name: 'Apelido do item (somente visual): app' }))
  const input = screen.getByRole('textbox', { name: 'Apelido do item (somente visual): app' })
  fireEvent.change(input, { target: { value: '  Aplicativo  ' } })
  fireEvent.keyDown(input, { key: 'Enter' })
  expect(screen.getByRole('button', { name: 'Aplicativo' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'app' })).toBeNull()
  expect(JSON.parse(localStorage.getItem('cosmarium.path-aliases') || '{}').state.aliases).toEqual({ '/projects/app': 'Aplicativo' })
  fireEvent.click(screen.getByRole('button', { name: 'Aplicativo' }))
  expect(onOpen).toHaveBeenCalledWith('/projects/app')
})

it('keeps the original name when the inline nickname is discarded or emptied', () => {
  localStorage.setItem(STORAGE.tagSections, JSON.stringify([{ id: 'docs', name: 'Projetos', tagIds: [], paths: ['/projects/app'] }]))
  renderSections()
  fireEvent.click(screen.getByRole('button', { name: 'Apelido do item (somente visual): app' }))
  const input = screen.getByRole('textbox', { name: 'Apelido do item (somente visual): app' })
  fireEvent.change(input, { target: { value: 'Temporário' } })
  fireEvent.keyDown(input, { key: 'Escape' })
  expect(screen.getByRole('button', { name: 'app' })).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Apelido do item (somente visual): app' }))
  const again = screen.getByRole('textbox', { name: 'Apelido do item (somente visual): app' })
  fireEvent.change(again, { target: { value: 'Aplicativo' } })
  fireEvent.blur(again)
  expect(screen.getByRole('button', { name: 'Aplicativo' })).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Apelido do item (somente visual): Aplicativo' }))
  const clearing = screen.getByRole('textbox', { name: 'Apelido do item (somente visual): app' })
  fireEvent.change(clearing, { target: { value: '' } })
  fireEvent.keyDown(clearing, { key: 'Enter' })
  expect(screen.getByRole('button', { name: 'app' })).toBeTruthy()
})

it('finds a section item by its nickname', () => {
  localStorage.setItem(
    STORAGE.tagSections,
    JSON.stringify([
      { id: 'docs', name: 'Projetos', tagIds: [], paths: ['/projects/app'] },
      { id: 'media', name: 'Mídia', tagIds: [], paths: ['/media/clip.mp4'] },
      { id: 'misc', name: 'Outros', tagIds: [], paths: ['/misc/readme.md'] }
    ])
  )
  usePathAliasStore.setState({ aliases: { '/projects/app': 'Aplicativo' } })
  renderSections()
  fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar nas seções' }), { target: { value: 'aplicativo' } })
  expect(screen.getByRole('button', { name: 'Aplicativo' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'clip.mp4' })).toBeNull()
})
