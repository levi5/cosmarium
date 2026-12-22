import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { PreferencesProvider } from '../../lib/preferences'
import { initialSpaces, useSpaceStore } from '../../stores/spaceStore'
import { SpaceBar } from '.'

beforeEach(() => {
  localStorage.clear()
  useSpaceStore.setState({ ...initialSpaces(), overviewOpen: false })
})

afterEach(cleanup)

const renderBar = () =>
  render(
    <PreferencesProvider>
      <SpaceBar />
    </PreferencesProvider>
  )

it('numbers unnamed spaces and switches the active one', () => {
  useSpaceStore.getState().addSpace()
  const [first, second] = useSpaceStore.getState().spaces
  useSpaceStore.getState().setActive(first.id)
  renderBar()

  const secondButton = screen.getByRole('button', { name: 'Espaço 2' })
  expect(screen.getByRole('button', { name: 'Espaço 1' }).getAttribute('aria-current')).toBe('true')
  fireEvent.click(secondButton)
  expect(useSpaceStore.getState().activeId).toBe(second.id)
})

it('creates a space and opens the overview from the bar', () => {
  renderBar()
  fireEvent.click(screen.getByRole('button', { name: 'Novo espaço' }))
  expect(useSpaceStore.getState().spaces).toHaveLength(2)
  fireEvent.click(screen.getByRole('button', { name: 'Ver espaços' }))
  expect(useSpaceStore.getState().overviewOpen).toBe(true)
})
