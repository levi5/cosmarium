import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, it } from 'vitest'

const stylesheets = [
  'src/global/tokens.css',
  'src/global/reset.css',
  'src/components/FileBrowser/styles.css',
  'src/global/material.css',
  'src/global/material-surfaces.css'
]
const TRANSPARENT = 'rgba(0, 0, 0, 0)'
let styles: HTMLStyleElement

beforeEach(() => {
  styles = document.createElement('style')
  styles.textContent = stylesheets.map((path) => readFileSync(path, 'utf8')).join('\n')
  document.head.append(styles)
})

afterEach(() => {
  document.body.replaceChildren()
  styles.remove()
  delete document.documentElement.dataset.material
})

function listing(tableClass: string, rowClass: string) {
  const table = document.createElement('div')
  table.className = tableClass
  const row = document.createElement('div')
  row.className = rowClass
  const field = document.createElement('textarea')
  field.className = 'file-rename__input'
  row.append(field)
  table.append(row)
  document.body.append(table)
  return { row, field }
}

it.each([
  ['file-table file-table--list', 'file-row is-renaming is-selected'],
  ['file-table file-table--details', 'file-row is-renaming is-active'],
  ['file-table file-table--grid', 'file-row is-renaming is-selected'],
  ['recents-list', 'recents-row is-renaming is-selected']
])('drops the row border and fill while renaming in %s', (tableClass, rowClass) => {
  const { row, field } = listing(tableClass, rowClass)
  const computed = getComputedStyle(row)
  expect(computed.borderTopColor).toBe(TRANSPARENT)
  expect(computed.borderBottomColor).toBe(TRANSPARENT)
  expect(computed.backgroundColor).toBe(TRANSPARENT)
  expect(computed.boxShadow === 'none' || computed.boxShadow === '').toBe(true)
  expect(getComputedStyle(field).borderTopWidth).toBe('1px')
})

it.each(['solid', 'mica', 'acrylic'])('draws no tile border around a renamed grid entry in %s material', (material) => {
  document.documentElement.dataset.material = material
  const { row } = listing('file-table file-table--grid', 'file-row is-renaming')
  const computed = getComputedStyle(row)
  expect(computed.borderTopColor).toBe(TRANSPARENT)
  expect(computed.backgroundColor).toBe(TRANSPARENT)
})

it('keeps the listing focus ring off the inline editor, which has its own border', () => {
  const rules = Array.from(styles.sheet?.cssRules ?? []).filter((rule): rule is CSSStyleRule => rule instanceof CSSStyleRule)
  const ringed = rules.filter((rule) => rule.selectorText.includes(':focus-visible') && /outline:\s*\d/.test(rule.cssText))
  expect(ringed.some((rule) => rule.selectorText.includes('.file-table :focus-visible'))).toBe(true)

  const silenced = rules.filter(
    (rule) => rule.selectorText.includes('.file-rename__input:focus-visible') && rule.style.getPropertyValue('outline-style') === 'none'
  )
  expect(silenced.map((rule) => rule.selectorText).join(' ')).toContain('.file-table .file-rename__input:focus-visible')
  expect(silenced.map((rule) => rule.selectorText).join(' ')).toContain('.recents-list .file-rename__input:focus-visible')
  for (const rule of silenced) expect(rules.indexOf(rule)).toBeGreaterThan(Math.max(...ringed.map((item) => rules.indexOf(item))))
})
