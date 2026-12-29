import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { computedCssValue } from '../../test/css'

const stylesheets = [
  'src/global/tokens.css',
  'src/global/reset.css',
  'src/components/base/Button/styles.css',
  'src/components/base/Dialog/styles.css',
  'src/components/TagDialog/styles.css',
  'src/components/Sidebar/styles.css',
  'src/global/material.css',
  'src/global/material-light.css',
  'src/global/material-surfaces.css'
]
let styles: HTMLStyleElement

beforeEach(() => {
  styles = document.createElement('style')
  styles.textContent = stylesheets.map((path) => readFileSync(path, 'utf8')).join('\n')
  document.head.append(styles)
  document.body.innerHTML = `
    <div class="dialog-backdrop tag-backdrop">
      <form class="dialog-panel tag-dialog tag-section-dialog">
        <div class="tag-section-field"><input id="name" /></div>
        <fieldset class="tag-section-filter">
          <div class="tag-section-filter__row"><span class="tag-section-select"><select id="mode"></select></span><input id="filter" /></div>
        </fieldset>
        <div class="tag-dialog__actions tag-section-actions">
          <button class="button button--secondary tag-section-actions__remove" id="remove"></button>
          <button class="button button--secondary" id="cancel"></button>
          <button class="button button--confirm" id="save"></button>
        </div>
      </form>
    </div>`
})

afterEach(() => {
  document.body.replaceChildren()
  styles.remove()
  delete document.documentElement.dataset.material
  delete document.documentElement.dataset.theme
})

const dialog = () => getComputedStyle(document.querySelector('.tag-section-dialog') as HTMLElement)
const pick = (id: string) => getComputedStyle(document.querySelector(`#${id}`) as HTMLElement)

it.each([
  ['dark', 'solid'],
  ['dark', 'mica'],
  ['dark', 'acrylic'],
  ['light', 'solid'],
  ['light', 'mica'],
  ['light', 'acrylic']
])('takes the dialog surface from the theme and material in %s / %s', (theme, material) => {
  document.documentElement.dataset.theme = theme
  document.documentElement.dataset.material = material
  expect(dialog().backgroundColor).toBe(computedCssValue('background-color', material === 'solid' ? 'var(--surface)' : 'var(--mat-veil)'))
  if (material === 'solid') {
    expect(dialog().getPropertyValue('background-image') || 'none').toBe('none')
  } else {
    expect(dialog().getPropertyValue('background-image')).toBe(
      computedCssValue('background-image', 'linear-gradient(var(--mat-tint), var(--mat-tint)), var(--mat-background)')
    )
    expect(dialog().getPropertyValue('background-attachment')).toBe('fixed')
  }
  expect(dialog().getPropertyValue('backdrop-filter') || 'none').toBe(
    material === 'solid' ? 'none' : computedCssValue('backdrop-filter', 'blur(var(--mat-blur)) saturate(var(--mat-sat))')
  )
})

it.each(['dark', 'light'])('paints the save action with the confirm green of the %s theme', (theme) => {
  document.documentElement.dataset.theme = theme
  const save = pick('save')
  expect(save.backgroundColor).toBe(computedCssValue('background-color', 'var(--confirm)'))
  expect(save.color).toBe(computedCssValue('color', 'var(--on-confirm)'))
  expect(save.borderTopColor).toBe(computedCssValue('border-top-color', 'var(--confirm-line)'))
})

it('draws the save button apart from the dialog surface whatever accent is chosen', () => {
  for (const accent of ['#9b7cff', '#1f2026', '#f8f9fb']) {
    document.documentElement.style.setProperty('--accent', accent)
    document.documentElement.style.setProperty('--accent-fg', accent)
    const save = pick('save')
    expect(save.backgroundColor, accent).not.toBe(dialog().backgroundColor)
    expect(save.borderTopWidth, accent).toBe('1px')
    expect(save.borderTopStyle, accent).toBe('solid')
  }
  document.documentElement.style.removeProperty('--accent')
  document.documentElement.style.removeProperty('--accent-fg')
})

it('keeps hardcoded colors out of the section dialog chrome', () => {
  const sheet = readFileSync('src/components/Sidebar/styles.css', 'utf8')
  const sectionRules = sheet.split(/\n(?=\S)/).filter((block) => block.includes('.tag-section'))
  for (const block of sectionRules) {
    expect(block, block.split('\n')[0]).not.toMatch(/#[0-9a-f]{3,8}\b/i)
    expect(block, block.split('\n')[0]).not.toMatch(/%23[0-9a-f]{3,8}/i)
  }
})
