import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { STORAGE } from '../../constants/storage'
import { PreferencesProvider } from '../../lib/preferences'
import { Settings } from '.'

afterEach(() => {
  cleanup()
  localStorage.clear()
  document.documentElement.removeAttribute('style')
  delete document.documentElement.dataset.theme
  delete document.documentElement.dataset.material
})

const renderSettings = () =>
  render(
    <PreferencesProvider>
      <Settings />
    </PreferencesProvider>
  )

const accentVariable = (name: string) => document.documentElement.style.getPropertyValue(name)

it('switches between the dark and light themes and keeps the choice', () => {
  renderSettings()
  const dark = screen.getByRole('button', { name: 'Escuro' })
  const light = screen.getByRole('button', { name: 'Claro' })

  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(dark.getAttribute('aria-pressed')).toBe('true')

  fireEvent.click(light)

  expect(document.documentElement.dataset.theme).toBe('light')
  expect(light.getAttribute('aria-pressed')).toBe('true')
  expect(dark.getAttribute('aria-pressed')).toBe('false')
  expect(light.className).toContain('selected')
  expect(localStorage.getItem(STORAGE.theme)).toBe('light')
})

it('applies the picked preset accent to the theme variables and marks it as selected', () => {
  renderSettings()
  const violet = screen.getByRole('button', { name: 'violet' })
  const blue = screen.getByRole('button', { name: 'blue' })

  expect(accentVariable('--accent')).toBe('#9b7cff')
  expect(violet.className).toContain('selected')

  fireEvent.click(blue)

  expect(accentVariable('--accent')).toBe('#3b9eff')
  expect(accentVariable('--accent-soft')).toBe('#3b9eff24')
  expect(blue.className).toContain('selected')
  expect(violet.className).not.toContain('selected')
  expect(localStorage.getItem(STORAGE.accent)).toBe('blue')
})

it('adopts a custom colour typed into the colour picker', () => {
  const { container } = renderSettings()
  fireEvent.click(screen.getByRole('button', { name: 'Cor personalizada' }))
  fireEvent.change(screen.getByLabelText('Hex'), { target: { value: '#112233' } })

  expect(accentVariable('--accent')).toBe('#112233')
  expect(accentVariable('--accent-soft')).toBe('#11223324')
  expect(localStorage.getItem(STORAGE.accent)).toBe('custom')
  expect(localStorage.getItem(STORAGE.customAccent)).toBe('#112233')

  const custom = container.querySelector<HTMLElement>('.accent-picker .color-picker__swatch')
  expect(custom?.className).toContain('selected')
  expect(custom?.style.background).toBe('rgb(17, 34, 51)')
  expect(screen.getByRole('button', { name: 'violet' }).className).not.toContain('selected')
})

it('adopts a custom colour dragged on the picker sliders', () => {
  renderSettings()
  fireEvent.click(screen.getByRole('button', { name: 'Cor personalizada' }))
  fireEvent.change(screen.getByLabelText('Matiz'), { target: { value: '120' } })
  fireEvent.change(screen.getByLabelText('Saturação'), { target: { value: '100' } })
  fireEvent.change(screen.getByLabelText('Luminosidade'), { target: { value: '50' } })

  expect(localStorage.getItem(STORAGE.accent)).toBe('custom')
  expect(accentVariable('--accent')).toBe('#00ff00')
})

it('ignores a malformed custom colour and falls back to the violet preset', () => {
  localStorage.setItem(STORAGE.accent, 'custom')
  localStorage.setItem(STORAGE.customAccent, 'not-a-colour')
  renderSettings()

  expect(accentVariable('--accent')).toBe('#9b7cff')
  expect(accentVariable('--accent-soft')).toBe('#9b7cff24')
})
