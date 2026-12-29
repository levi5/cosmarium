import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { TAG_COLORS } from '../../constants/files'
import type { Tag } from '../../lib/organizer'
import { PreferencesProvider } from '../../lib/preferences'
import { TagDialog } from '.'

const labels = {
  create: 'Criar etiqueta',
  edit: 'Editar etiqueta',
  name: 'Nome',
  cancel: 'Cancelar',
  save: 'Salvar',
  deleteTag: 'Excluir etiqueta',
  unassignTag: 'Remover etiqueta',
  deleteTagConfirm: 'Excluir etiqueta de todos os arquivos'
}

const tag: Tag = { id: 'tag-1', name: 'Fotos', color: TAG_COLORS[0], emoji: '📁' }

const renderDialog = (handlers: { onCreate?: () => void; onUpdate?: (id: string, tag: Omit<Tag, 'id'>) => void; tags?: Tag[] } = {}) =>
  render(
    <PreferencesProvider>
      <TagDialog
        tags={handlers.tags ?? [tag]}
        labels={labels}
        onAssign={vi.fn()}
        onUnassign={vi.fn()}
        onDeleteTag={vi.fn()}
        onCreate={handlers.onCreate ?? vi.fn()}
        onUpdate={handlers.onUpdate ?? vi.fn()}
        onClose={vi.fn()}
      />
    </PreferencesProvider>
  )

afterEach(cleanup)

it('recolours an existing tag without creating another one', () => {
  const onUpdate = vi.fn()
  const onCreate = vi.fn()
  renderDialog({ onUpdate, onCreate })

  fireEvent.click(screen.getByRole('button', { name: `${labels.edit}: ${tag.name}` }))
  expect(screen.getByText(labels.edit)).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: TAG_COLORS[2] }))
  fireEvent.click(screen.getByRole('button', { name: labels.save }))

  expect(onCreate).not.toHaveBeenCalled()
  expect(onUpdate).toHaveBeenCalledWith(tag.id, { name: tag.name, color: TAG_COLORS[2], emoji: tag.emoji })
})

it('previews the picked colour on the tag being edited and leaves edit mode on cancel', () => {
  renderDialog()

  fireEvent.click(screen.getByRole('button', { name: `${labels.edit}: ${tag.name}` }))
  fireEvent.click(screen.getByRole('button', { name: TAG_COLORS[3] }))
  const chip = document.querySelector<HTMLElement>('.tag-chip')
  expect(chip?.getAttribute('style')).toContain(TAG_COLORS[3])

  const cancels = screen.getAllByRole('button', { name: labels.cancel })
  fireEvent.click(cancels[cancels.length - 1])
  expect(chip?.getAttribute('style')).toContain(tag.color)
  expect(screen.getByText(labels.create)).toBeTruthy()
})

it('still creates a new tag when nothing is being edited', () => {
  const onCreate = vi.fn()
  renderDialog({ onCreate })

  fireEvent.change(screen.getByPlaceholderText(labels.name), { target: { value: 'Trabalho' } })
  fireEvent.click(screen.getByRole('button', { name: TAG_COLORS[1] }))
  fireEvent.click(screen.getByRole('button', { name: labels.save }))

  expect(onCreate).toHaveBeenCalledWith({ name: 'Trabalho', color: TAG_COLORS[1], emoji: expect.any(String) })
})

it('gives a tag an icon and drops it again when a symbol is picked', () => {
  const onCreate = vi.fn()
  const onUpdate = vi.fn()
  renderDialog({ onCreate, onUpdate })

  fireEvent.change(screen.getByPlaceholderText(labels.name), { target: { value: 'Trabalho' } })
  fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar ícone' }), { target: { value: 'maleta' } })
  fireEvent.click(screen.getByRole('button', { name: 'briefcase' }))
  fireEvent.click(screen.getByRole('button', { name: labels.save }))
  expect(onCreate).toHaveBeenCalledWith({ name: 'Trabalho', color: TAG_COLORS[0], emoji: expect.any(String), icon: 'briefcase' })

  fireEvent.click(screen.getByRole('button', { name: `${labels.edit}: ${tag.name}` }))
  fireEvent.click(screen.getByRole('button', { name: 'briefcase' }))
  fireEvent.click(screen.getByRole('button', { name: '✦' }))
  fireEvent.click(screen.getByRole('button', { name: labels.save }))
  expect(onUpdate).toHaveBeenCalledWith(tag.id, { name: tag.name, color: tag.color, emoji: '✦', icon: undefined })
})

it('filters a long tag list down to the one being looked for', () => {
  const tags: Tag[] = Array.from({ length: 12 }, (_, index) => ({
    id: `tag-${index}`,
    name: index === 7 ? 'Relatórios' : `Etiqueta ${index}`,
    color: TAG_COLORS[0],
    emoji: '✦'
  }))
  renderDialog({ tags })

  fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar etiquetas' }), { target: { value: 'relatorios' } })
  expect(document.querySelectorAll('.tag-chip')).toHaveLength(1)
  expect(screen.getByRole('button', { name: `${labels.edit}: Relatórios` })).toBeTruthy()

  fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar etiquetas' }), { target: { value: 'zzz' } })
  expect(document.querySelectorAll('.tag-chip')).toHaveLength(0)
  expect(screen.getByText('Nenhuma etiqueta com esse nome.')).toBeTruthy()
})

it('shows how many entries are being tagged and which tags only some of them carry', () => {
  const tags: Tag[] = [
    { id: 'all', name: 'Todos', color: TAG_COLORS[0], emoji: '✦' },
    { id: 'some', name: 'Alguns', color: TAG_COLORS[1], emoji: '✦' },
    { id: 'none', name: 'Nenhum', color: TAG_COLORS[2], emoji: '✦' }
  ]
  const onAssign = vi.fn()
  render(
    <PreferencesProvider>
      <TagDialog
        tags={tags}
        labels={labels}
        targetSummary="3 itens selecionados"
        assignmentOf={(tagId) => (tagId === 'all' ? 'all' : tagId === 'some' ? 'some' : 'none')}
        onAssign={onAssign}
        onUnassign={vi.fn()}
        onDeleteTag={vi.fn()}
        onCreate={vi.fn()}
        onUpdate={vi.fn()}
        onClose={vi.fn()}
      />
    </PreferencesProvider>
  )

  expect(screen.getByText('3 itens selecionados')).toBeTruthy()
  expect(document.querySelectorAll('.tag-chip--all')).toHaveLength(1)
  expect(document.querySelectorAll('.tag-chip--some')).toHaveLength(1)
  expect(document.querySelectorAll('.tag-chip--none')).toHaveLength(1)

  const someChip = document.querySelector<HTMLElement>('.tag-chip--some .tag-chip__assign')
  if (!someChip) throw new Error('Missing chip')
  fireEvent.click(someChip)
  expect(onAssign).toHaveBeenCalledWith('some')
})
