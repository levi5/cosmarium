import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { OrganizerProvider } from '../../lib/organizer'
import { PreferencesProvider } from '../../lib/preferences'
import { TagManager } from '.'

function renderManager() {
  return render(
    <PreferencesProvider>
      <OrganizerProvider>
        <TagManager />
      </OrganizerProvider>
    </PreferencesProvider>
  )
}

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('cosmarium-language', 'en')
  localStorage.setItem(
    'cosmarium-tags',
    JSON.stringify([
      { id: 'work', name: 'Work', color: '#ffffff', emoji: '📁' },
      { id: 'idle', name: 'Idle', color: '#000000', emoji: '📌' }
    ])
  )
  localStorage.setItem('cosmarium-tagged-paths', JSON.stringify({ '/a.txt': ['work'], '/b.txt': ['work'] }))
})
afterEach(cleanup)

it('manages tags from the sidebar without a file selected, showing how many entries each one holds', () => {
  renderManager()
  fireEvent.click(screen.getByRole('button', { name: 'Manage tags' }))

  expect(screen.getByTitle('2 tagged items').textContent).toBe('2')
  expect(screen.getByTitle('No tagged items').textContent).toBe('0')
  expect(screen.queryByRole('button', { name: /Remove tag: Work/ })).toBeNull()
})

it('renames a tag in place', () => {
  renderManager()
  fireEvent.click(screen.getByRole('button', { name: 'Manage tags' }))
  fireEvent.click(screen.getByRole('button', { name: 'Edit tag: Work' }))
  fireEvent.change(screen.getByPlaceholderText('Tag name'), { target: { value: 'Projects' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))

  expect(JSON.parse(localStorage.getItem('cosmarium-tags') ?? '[]')[0].name).toBe('Projects')
})

it('asks before deleting a tag from every entry', () => {
  renderManager()
  fireEvent.click(screen.getByRole('button', { name: 'Manage tags' }))
  fireEvent.click(screen.getByRole('button', { name: 'Delete tag from all files: Work' }))
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }))

  expect(JSON.parse(localStorage.getItem('cosmarium-tags') ?? '[]').map((tag: { id: string }) => tag.id)).toEqual(['idle'])
  expect(JSON.parse(localStorage.getItem('cosmarium-tagged-paths') ?? '{}')).toEqual({})
})
