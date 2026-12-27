import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, it } from 'vitest'

const stylesheets = [
  'src/global/tokens.css',
  'src/global/reset.css',
  'src/components/base/Button/styles.css',
  'src/components/TagDialog/styles.css',
  'src/components/base/MultiSelect/styles.css',
  'src/components/Sidebar/styles.css'
]
const TRANSPARENT = 'rgba(0, 0, 0, 0)'
let styles: HTMLStyleElement

beforeEach(() => {
  styles = document.createElement('style')
  styles.textContent = stylesheets.map((path) => readFileSync(path, 'utf8')).join('\n')
  document.head.append(styles)
  document.body.innerHTML = `
    <form class="tag-dialog tag-section-dialog">
      <div class="tag-dialog__top"><strong class="tag-section-title"></strong><button type="button"></button></div>
      <div class="tag-section-field"><span class="tag-section-field__icon"></span><input id="name" /></div>
      <fieldset class="tag-section-filter">
        <legend></legend>
        <div class="tag-section-filter__row">
          <span class="tag-section-select"><select id="mode"></select><span class="tag-section-select__arrow"></span></span>
          <input id="filter" />
        </div>
      </fieldset>
      <fieldset class="tag-section-options">
        <legend></legend>
        <div class="multiselect"><div class="multiselect__search"><input id="tagSearch" type="search" /></div><div class="multiselect__list"></div></div>
      </fieldset>
      <div class="tag-dialog__actions tag-section-actions">
        <button class="button button--secondary tag-section-actions__remove" id="remove"></button>
        <button class="button button--secondary" id="cancel"></button>
        <button class="button button--confirm" id="save"></button>
      </div>
    </form>`
})

afterEach(() => {
  document.body.replaceChildren()
  styles.remove()
})

const pick = (id: string) => getComputedStyle(document.querySelector(`#${id}`) as HTMLElement)

it('lines the name, mode and filter controls up on the same height', () => {
  expect(pick('name').height).toBe('36px')
  expect(pick('mode').height).toBe('36px')
  expect(pick('filter').height).toBe('36px')
  expect(pick('name').borderRadius).toBe('8px')
  expect(pick('mode').borderRadius).toBe('8px')
  expect(pick('filter').borderRadius).toBe('8px')
})

it('gives the mode select its own border and arrow instead of the bare dialog surface', () => {
  const select = pick('mode')
  expect(select.appearance).toBe('none')
  expect(select.borderTopWidth).toBe('1px')
  expect(select.backgroundColor).not.toBe(TRANSPARENT)
  expect(select.paddingRight).toBe('30px')
  const arrow = getComputedStyle(document.querySelector('.tag-section-select__arrow') as HTMLElement)
  expect(arrow.position).toBe('absolute')
  expect(arrow.pointerEvents).toBe('none')
})

it('keeps the dialog buttons readable against the dialog background', () => {
  for (const id of ['cancel', 'remove']) {
    expect(pick(id).borderTopWidth).toBe('1px')
  }
  expect(pick('cancel').backgroundColor).not.toBe(TRANSPARENT)
  expect(pick('save').backgroundColor).not.toBe(TRANSPARENT)
  expect(pick('remove').width).toBe('36px')
  expect(pick('remove').marginRight).toBe('auto')
})

it('keeps the tag rows at the same text size as the fields', () => {
  document
    .querySelector('.multiselect__list')
    ?.insertAdjacentHTML(
      'beforeend',
      '<label id="row" class="multiselect__option"><span class="multiselect__glyph"></span><span class="multiselect__label">Trabalho</span></label>'
    )
  expect(pick('row').fontSize).toBe('13px')
  expect(getComputedStyle(document.querySelector('.multiselect__label') as HTMLElement).fontSize).toBe('13px')
  expect(pick('name').fontSize).toBe('13px')
})

it('keeps the tag search field inside the dialog field sizing', () => {
  expect(pick('tagSearch').height).toBe('32px')
  expect(pick('tagSearch').borderRadius).toBe('8px')
  expect(pick('tagSearch').fontSize).toBe('13px')
})

it('frames the tag list as one scrollable box instead of loose rows', () => {
  const list = getComputedStyle(document.querySelector('.multiselect__list') as HTMLElement)
  expect(list.borderTopWidth).toBe('1px')
  expect(list.borderRadius).toBe('8px')
  expect(list.padding).toBe('10px')
  expect(list.overflowY).toBe('auto')
  expect(list.backgroundColor).not.toBe(TRANSPARENT)
})

it('separates the actions row from the fields', () => {
  const actions = getComputedStyle(document.querySelector('.tag-section-actions') as HTMLElement)
  expect(actions.borderTopWidth).toBe('1px')
  expect(actions.paddingTop).toBe('14px')
  expect(actions.alignItems).toBe('center')
})

it('strips the browser fieldset padding so every row shares one left edge', () => {
  for (const selector of ['.tag-section-filter', '.tag-section-options']) {
    const fieldset = getComputedStyle(document.querySelector(selector) as HTMLElement)
    expect(fieldset.padding).toBe('0px')
    expect(fieldset.margin).toBe('0px')
    expect(fieldset.borderTopWidth).toBe('0px')
  }
  for (const legend of Array.from(document.querySelectorAll('.tag-section-dialog legend'))) {
    expect(getComputedStyle(legend).padding).toBe('0px')
  }
})
