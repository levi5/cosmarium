import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { SortMenu } from '.'

const labels = {
  sort: 'Sort',
  byName: 'Name',
  byModified: 'Modified',
  byCreated: 'Created',
  byAccessed: 'Accessed',
  byType: 'Type',
  bySize: 'Size',
  ascending: 'Ascending',
  descending: 'Descending',
  foldersFirst: 'Folders first'
}

function openMenu(foldersFirst: boolean, onFoldersFirst = vi.fn()) {
  render(
    <SortMenu
      sortKey="name"
      sortDirection="asc"
      foldersFirst={foldersFirst}
      labels={labels}
      onSort={vi.fn()}
      onDirection={vi.fn()}
      onFoldersFirst={onFoldersFirst}
    />
  )
  fireEvent.click(screen.getByRole('button', { name: 'Sort' }))
  return onFoldersFirst
}

afterEach(cleanup)

it('lets folders stop being pinned to the top of the listing', () => {
  const onFoldersFirst = openMenu(true)
  const toggle = screen.getByRole('menuitemcheckbox', { name: 'Folders first' })

  expect(toggle.getAttribute('aria-checked')).toBe('true')
  fireEvent.click(toggle)
  expect(onFoldersFirst).toHaveBeenCalledWith(false)
})

it('shows the toggle as off once folders are mixed in', () => {
  openMenu(false)
  expect(screen.getByRole('menuitemcheckbox', { name: 'Folders first' }).getAttribute('aria-checked')).toBe('false')
})
