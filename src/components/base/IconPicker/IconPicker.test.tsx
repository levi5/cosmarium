import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { IconPicker } from '.'
import { PICKABLE_ICONS } from '../../../constants/icons'

afterEach(cleanup)

function setup(value?: 'folder') {
  const onSelect = vi.fn()
  render(<IconPicker value={value} onSelect={onSelect} searchLabel="Buscar ícone" noResultsLabel="Nenhum ícone com esse nome." clearLabel="Limpar pesquisa" />)
  return onSelect
}

it('offers every pickable icon and marks the current one', () => {
  setup('folder')
  expect(screen.getAllByRole('button').filter((button) => button.className === 'icon-picker__icon')).toHaveLength(PICKABLE_ICONS.length)
  expect(screen.getByRole('button', { name: 'folder' }).getAttribute('aria-current')).toBe('true')
})

it('finds icons by meaning in the interface language, accents included', () => {
  setup()
  const search = screen.getByRole('searchbox', { name: 'Buscar ícone' })
  fireEvent.change(search, { target: { value: 'café' } })
  expect(screen.getByRole('button', { name: 'coffee' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'folder' })).toBeNull()
  fireEvent.change(search, { target: { value: 'pasta' } })
  expect(screen.getByRole('button', { name: 'folder' })).toBeTruthy()
})

it('reports when nothing matches and clears the search', () => {
  setup()
  const search = screen.getByRole('searchbox', { name: 'Buscar ícone' })
  fireEvent.change(search, { target: { value: 'zzz' } })
  expect(screen.getByText('Nenhum ícone com esse nome.')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Limpar pesquisa' }))
  expect(screen.getByRole('button', { name: 'folder' })).toBeTruthy()
})

it('picks the first match on Enter', () => {
  const onSelect = setup()
  const search = screen.getByRole('searchbox', { name: 'Buscar ícone' })
  fireEvent.change(search, { target: { value: 'foguete' } })
  fireEvent.keyDown(search, { key: 'Enter' })
  expect(onSelect).toHaveBeenCalledWith('rocket')
})
