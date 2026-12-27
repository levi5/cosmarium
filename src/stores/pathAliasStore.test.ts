import { beforeEach, expect, it } from 'vitest'
import { pathLabel, usePathAliasStore } from './pathAliasStore'

beforeEach(() => usePathAliasStore.setState({ aliases: {} }))

it('falls back to the entry name when there is no alias', () => {
  expect(pathLabel('/projects/app', {})).toBe('app')
  expect(pathLabel('/projects/app', { '/projects/app': 'Trabalho' })).toBe('Trabalho')
})

it('stores and clears an alias for a path', () => {
  usePathAliasStore.getState().setAlias('/projects/app', '  Trabalho  ')
  expect(usePathAliasStore.getState().aliases).toEqual({ '/projects/app': 'Trabalho' })
  usePathAliasStore.getState().setAlias('/projects/app', '   ')
  expect(usePathAliasStore.getState().aliases).toEqual({})
})
