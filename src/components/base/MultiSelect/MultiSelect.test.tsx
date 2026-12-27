import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MultiSelect, type MultiSelectOption } from '.'

afterEach(cleanup)

const options: MultiSelectOption[] = [
  { id: 'work', label: 'Trabalho', emoji: '✦', color: '#ffffff' },
  { id: 'home', label: 'Pessoal', icon: 'home' },
  { id: 'trip', label: 'Viagem', icon: 'airplane' },
  { id: 'bills', label: 'Contas', icon: 'money' },
  { id: 'photos', label: 'Fotos', icon: 'image' },
  { id: 'code', label: 'Código', icon: 'code' },
  { id: 'docs', label: 'Documentos', icon: 'file' },
  { id: 'music', label: 'Músicas', icon: 'music' },
  { id: 'games', label: 'Jogos', icon: 'games' }
]

function setup(selected: string[] = []) {
  const onChange = vi.fn()
  render(
    <MultiSelect
      options={options}
      selected={selected}
      onChange={onChange}
      searchLabel="Buscar etiquetas"
      clearLabel="Limpar pesquisa"
      removeLabel="Remover etiqueta da seleção"
      emptyLabel="Nenhuma etiqueta"
      noResultsLabel="Nenhuma etiqueta com esse nome."
    />
  )
  return onChange
}

it('narrows the options by search, ignoring case and accents', () => {
  setup()
  const search = screen.getByRole('searchbox', { name: 'Buscar etiquetas' })
  fireEvent.change(search, { target: { value: 'musicas' } })
  expect(screen.getAllByRole('checkbox')).toHaveLength(1)
  expect(screen.getByRole('checkbox', { name: 'Músicas' })).toBeTruthy()
  fireEvent.change(search, { target: { value: 'nada' } })
  expect(screen.queryAllByRole('checkbox')).toHaveLength(0)
  expect(screen.getByText('Nenhuma etiqueta com esse nome.')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Limpar pesquisa' }))
  expect(screen.getAllByRole('checkbox')).toHaveLength(options.length)
})

it('selects the first match when Enter is pressed in the search field', () => {
  const onChange = setup()
  fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar etiquetas' }), { target: { value: 'via' } })
  fireEvent.keyDown(screen.getByRole('searchbox', { name: 'Buscar etiquetas' }), { key: 'Enter' })
  expect(onChange).toHaveBeenCalledWith(['trip'])
})

it('shows the selected options as chips that unselect on click', () => {
  const onChange = setup(['work', 'trip'])
  expect(screen.getByRole('button', { name: 'Remover etiqueta da seleção: Trabalho' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Remover etiqueta da seleção: Viagem' }))
  expect(onChange).toHaveBeenCalledWith(['work'])
})

it('keeps selected options visible while the search hides the rest', () => {
  setup(['work'])
  fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar etiquetas' }), { target: { value: 'jogos' } })
  expect(screen.getByRole('button', { name: 'Remover etiqueta da seleção: Trabalho' })).toBeTruthy()
  expect(screen.getAllByRole('checkbox')).toHaveLength(1)
})

it('hides the search field when there are few options and reports an empty list', () => {
  const onChange = vi.fn()
  render(
    <MultiSelect
      options={[]}
      selected={[]}
      onChange={onChange}
      searchLabel="Buscar etiquetas"
      emptyLabel="Nenhuma etiqueta"
      noResultsLabel="Nenhuma etiqueta com esse nome."
    />
  )
  expect(screen.queryByRole('searchbox')).toBeNull()
  expect(screen.getByText('Nenhuma etiqueta')).toBeTruthy()
})
