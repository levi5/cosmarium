import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { PreferencesProvider } from '../../../lib/preferences'
import { ColorPicker } from '.'

afterEach(cleanup)

function Harness({ initial, selected, onChange }: { initial: string; selected: boolean; onChange: (hex: string) => void }) {
  const [color, setColor] = useState(initial)
  return (
    <PreferencesProvider>
      <ColorPicker
        value={color}
        selected={selected}
        onChange={(hex) => {
          setColor(hex)
          onChange(hex)
        }}
      />
    </PreferencesProvider>
  )
}

const renderPicker = (onChange = vi.fn(), value = '#9b7cff', selected = false) => {
  render(<Harness initial={value} selected={selected} onChange={onChange} />)
  return onChange
}

it('stays closed until the swatch is pressed', () => {
  renderPicker()
  expect(screen.queryByLabelText('Hex')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Cor personalizada' }))
  expect(screen.getByLabelText('Hex')).toBeTruthy()
})

it('reports the colour built from the sliders', () => {
  const onChange = renderPicker()
  fireEvent.click(screen.getByRole('button', { name: 'Cor personalizada' }))
  fireEvent.change(screen.getByLabelText('Matiz'), { target: { value: '0' } })
  fireEvent.change(screen.getByLabelText('Saturação'), { target: { value: '100' } })
  fireEvent.change(screen.getByLabelText('Luminosidade'), { target: { value: '50' } })
  expect(onChange).toHaveBeenLastCalledWith('#ff0000')
})

it('accepts a typed hex, short or long, and ignores incomplete input', () => {
  const onChange = renderPicker()
  fireEvent.click(screen.getByRole('button', { name: 'Cor personalizada' }))
  const hex = screen.getByLabelText('Hex')
  fireEvent.change(hex, { target: { value: '#1122' } })
  expect(onChange).not.toHaveBeenCalled()
  fireEvent.change(hex, { target: { value: '#abc' } })
  expect(onChange).toHaveBeenLastCalledWith('#aabbcc')
  fireEvent.change(hex, { target: { value: '#112233' } })
  expect(onChange).toHaveBeenLastCalledWith('#112233')
})

it('closes on Escape and on a click outside', () => {
  renderPicker()
  const swatch = screen.getByRole('button', { name: 'Cor personalizada' })
  fireEvent.click(swatch)
  fireEvent.keyDown(window, { key: 'Escape' })
  expect(screen.queryByLabelText('Hex')).toBeNull()

  fireEvent.click(swatch)
  fireEvent.mouseDown(document.body)
  expect(screen.queryByLabelText('Hex')).toBeNull()
})

it('shows the chosen colour on the swatch once selected', () => {
  renderPicker(vi.fn(), '#112233', true)
  const swatch = screen.getByRole('button', { name: 'Cor personalizada' })
  expect(swatch.className).toContain('selected')
  expect(swatch.style.background).toBe('rgb(17, 34, 51)')
})
