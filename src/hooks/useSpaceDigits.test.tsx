import { cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { initialSpaces, useSpaceStore } from '../stores/spaceStore'
import { useSpaceDigits } from './useSpaceDigits'

const press = (key: string, target: EventTarget = window) => {
  const event = new KeyboardEvent('keydown', { key, ctrlKey: true, bubbles: true, cancelable: true })
  target.dispatchEvent(event)
  return event
}

beforeEach(() => {
  localStorage.clear()
  useSpaceStore.setState({ ...initialSpaces(), overviewOpen: false })
  renderHook(() => useSpaceDigits())
})
afterEach(cleanup)

it('jumps to the space at the pressed position and ignores missing ones', () => {
  const [first] = useSpaceStore.getState().spaces
  const second = useSpaceStore.getState().addSpace()
  useSpaceStore.getState().setActive(first.id)

  expect(press('2').defaultPrevented).toBe(true)
  expect(useSpaceStore.getState().activeId).toBe(second)

  expect(press('9').defaultPrevented).toBe(false)
  expect(useSpaceStore.getState().activeId).toBe(second)
})

it('leaves typing in a field untouched', () => {
  const first = useSpaceStore.getState().activeId
  useSpaceStore.getState().addSpace()
  useSpaceStore.getState().setActive(first)
  const input = document.body.appendChild(document.createElement('input'))

  press('2', input)
  expect(useSpaceStore.getState().activeId).toBe(first)
  input.remove()
})
