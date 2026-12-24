import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { useDragScroll } from './useDragScroll'

const sizes = { scrollWidth: 900, clientWidth: 300, scrollLeft: 0 }

const stub = (property: 'scrollWidth' | 'clientWidth' | 'scrollLeft') =>
  Object.defineProperty(HTMLElement.prototype, property, {
    configurable: true,
    get: () => sizes[property],
    set: (value: number) => {
      sizes[property] = value
    }
  })

const Rail = () => {
  const pan = useDragScroll<HTMLDivElement>()
  return (
    <div data-testid="rail" ref={pan.ref} className={`${pan.pannable ? 'is-pannable' : ''} ${pan.panning ? 'is-panning' : ''}`.trim()} {...pan.handlers}>
      <button type="button">Space 1</button>
    </div>
  )
}

afterEach(() => {
  cleanup()
  sizes.scrollWidth = 900
  sizes.clientWidth = 300
  sizes.scrollLeft = 0
})

it('pans the rail horizontally while dragging its empty space', () => {
  for (const property of ['scrollWidth', 'clientWidth', 'scrollLeft'] as const) stub(property)
  render(<Rail />)
  const rail = screen.getByTestId('rail')
  expect(rail.className).toContain('is-pannable')

  fireEvent.pointerDown(rail, { button: 0, pointerId: 1, clientX: 200 })
  fireEvent.pointerMove(rail, { pointerId: 1, clientX: 120 })
  expect(sizes.scrollLeft).toBe(80)
  expect(rail.className).toContain('is-panning')

  fireEvent.pointerUp(rail, { pointerId: 1 })
  fireEvent.pointerMove(rail, { pointerId: 1, clientX: 40 })
  expect(sizes.scrollLeft).toBe(80)
  expect(rail.className).not.toContain('is-panning')
})

it('ignores tiny drags and drags that start on a control', () => {
  for (const property of ['scrollWidth', 'clientWidth', 'scrollLeft'] as const) stub(property)
  render(<Rail />)
  const rail = screen.getByTestId('rail')

  fireEvent.pointerDown(rail, { button: 0, pointerId: 1, clientX: 200 })
  fireEvent.pointerMove(rail, { pointerId: 1, clientX: 197 })
  expect(sizes.scrollLeft).toBe(0)
  fireEvent.pointerUp(rail, { pointerId: 1 })

  fireEvent.pointerDown(screen.getByRole('button'), { button: 0, pointerId: 2, clientX: 200 })
  fireEvent.pointerMove(rail, { pointerId: 2, clientX: 100 })
  expect(sizes.scrollLeft).toBe(0)
})

it('stays idle when nothing overflows', () => {
  sizes.scrollWidth = 300
  for (const property of ['scrollWidth', 'clientWidth', 'scrollLeft'] as const) stub(property)
  render(<Rail />)
  const rail = screen.getByTestId('rail')
  expect(rail.className).not.toContain('is-pannable')

  fireEvent.pointerDown(rail, { button: 0, pointerId: 1, clientX: 200 })
  fireEvent.pointerMove(rail, { pointerId: 1, clientX: 100 })
  expect(sizes.scrollLeft).toBe(0)
})
