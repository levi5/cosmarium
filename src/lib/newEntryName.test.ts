import { expect, it } from 'vitest'
import { uniqueName } from './newEntryName'

it('keeps the plain name when nothing else uses it', () => {
  expect(uniqueName('Nova pasta', ['relatório.pdf'])).toBe('Nova pasta')
  expect(uniqueName('Novo arquivo', [], '.txt')).toBe('Novo arquivo.txt')
})

it('numbers the name until it stops colliding with siblings', () => {
  expect(uniqueName('Nova pasta', ['Nova pasta'])).toBe('Nova pasta 2')
  expect(uniqueName('Nova pasta', ['Nova pasta', 'Nova pasta 2', 'Nova pasta 3'])).toBe('Nova pasta 4')
  expect(uniqueName('Novo arquivo', ['Novo arquivo.txt'], '.txt')).toBe('Novo arquivo 2.txt')
})

it('only counts collisions with the same extension', () => {
  expect(uniqueName('Novo arquivo', ['Novo arquivo', 'Novo arquivo.md'], '.txt')).toBe('Novo arquivo.txt')
})
