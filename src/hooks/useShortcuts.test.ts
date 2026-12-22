import { expect, it, vi } from 'vitest'
import { SHORTCUTS } from '../constants/shortcuts'
import { dispatchShortcut } from './useShortcuts'

const keyEvent = (init: KeyboardEventInit) => new KeyboardEvent('keydown', { cancelable: true, ...init })

it('cycles spaces forward and backward with the default bindings', () => {
  const nextSpace = vi.fn()
  const previousSpace = vi.fn()
  const options = { enabled: true, handlers: { nextSpace, previousSpace } }

  expect(dispatchShortcut(keyEvent({ key: 'PageDown', ctrlKey: true }), options, {})).toBe(true)
  expect(dispatchShortcut(keyEvent({ key: 'PageUp', ctrlKey: true }), options, {})).toBe(true)
  expect(nextSpace).toHaveBeenCalledTimes(1)
  expect(previousSpace).toHaveBeenCalledTimes(1)
})

it('honours a custom binding for cycling spaces', () => {
  const nextSpace = vi.fn()
  const options = { enabled: true, handlers: { nextSpace } }

  expect(dispatchShortcut(keyEvent({ key: 'PageDown', ctrlKey: true }), options, { nextSpace: 'alt+n' })).toBe(false)
  expect(dispatchShortcut(keyEvent({ key: 'n', altKey: true }), options, { nextSpace: 'alt+n' })).toBe(true)
  expect(nextSpace).toHaveBeenCalledTimes(1)
})

it('keeps every default binding unique', () => {
  const combos = SHORTCUTS.map((definition) => definition.defaultCombo)
  expect(new Set(combos).size).toBe(combos.length)
})
