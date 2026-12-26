import { expect, it } from 'vitest'
import { compileFilter, entryName } from './sectionFilter'

it('matches on the entry name, not on the folders above it', () => {
  expect(entryName('/home/user/docs/report.pdf')).toBe('report.pdf')
  expect(entryName('C:\\docs\\report.pdf')).toBe('report.pdf')
  const matches = compileFilter({ mode: 'text', value: 'docs' })
  expect(matches?.('/docs/report.pdf')).toBe(false)
  expect(matches?.('/home/docs-2024.txt')).toBe(true)
})

it('accepts everything when there is no filter', () => {
  expect(compileFilter(undefined)?.('/anything')).toBe(true)
  expect(compileFilter({ mode: 'regex', value: '   ' })?.('/anything')).toBe(true)
})

it('ignores case in every mode', () => {
  expect(compileFilter({ mode: 'text', value: 'REPORT' })?.('/report.pdf')).toBe(true)
  expect(compileFilter({ mode: 'glob', value: '*.PDF' })?.('/report.pdf')).toBe(true)
  expect(compileFilter({ mode: 'regex', value: '^REPORT' })?.('/report.pdf')).toBe(true)
})

it('anchors wildcards and escapes the rest of the pattern', () => {
  const pdfs = compileFilter({ mode: 'glob', value: '*.pdf' })
  expect(pdfs?.('/a/report.pdf')).toBe(true)
  expect(pdfs?.('/a/report.pdf.bak')).toBe(false)
  expect(compileFilter({ mode: 'glob', value: 'nota-?.txt' })?.('/nota-7.txt')).toBe(true)
  expect(compileFilter({ mode: 'glob', value: 'nota-?.txt' })?.('/nota-77.txt')).toBe(false)
  expect(compileFilter({ mode: 'glob', value: 'a+b.txt' })?.('/a+b.txt')).toBe(true)
})

it('reports a broken regex instead of matching nothing silently', () => {
  expect(compileFilter({ mode: 'regex', value: '[' })).toBeNull()
  expect(compileFilter({ mode: 'regex', value: '^nota-\\d+$' })?.('/nota-12')).toBe(true)
})
