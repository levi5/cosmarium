import { globSync, readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { computedCssValue } from '../test/css'

const surfaces = ['dialog-panel', 'dialog-panel preview-pane', 'context-menu', 'file-context-menu', 'background-context-menu', 'dropdown']
const stylesheets = [
  ...[
    'base/ContextMenu',
    'base/Dialog',
    'base/Dropdown',
    'FileContextMenu',
    'BackgroundContextMenu',
    'PreviewPane',
    'FileTools',
    'PromptDialog',
    'ConflictDialog',
    'ConfirmDialog',
    'ShortcutsDialog',
    'TagDialog',
    'PropertiesDialog',
    'SearchBox',
    'StatusBar',
    'FileBrowser',
    'DriveOverview',
    'DetailsPane',
    'OpenWithDialog',
    'base/Button',
    'base/Switch',
    'base/IconButton',
    'SecondaryPane',
    'Productivity',
    'SpacesOverview'
  ].map((component) => `src/components/${component}/styles.css`),
  'src/global/tokens.css',
  'src/pages/Settings/styles.css',
  'src/global/material.css',
  'src/global/material-light.css',
  'src/global/material-surfaces.css'
]
let styles: HTMLStyleElement
let reducedStyles: HTMLStyleElement

beforeEach(() => {
  styles = document.createElement('style')
  styles.textContent = stylesheets.map((path) => readFileSync(path, 'utf8')).join('\n')
  document.head.append(styles)
  reducedStyles = document.createElement('style')
})

afterEach(() => {
  document.body.replaceChildren()
  styles.remove()
  reducedStyles.remove()
  delete document.documentElement.dataset.material
  delete document.documentElement.dataset.theme
})

function surface(className: string) {
  const element = document.createElement('div')
  element.className = className
  document.body.append(element)
  return element
}

it('uses the contrast-adjusted accent for icon and text foregrounds', () => {
  for (const path of globSync('src/components/**/*.css')) {
    expect(readFileSync(path, 'utf8'), path).not.toMatch(/^\s*color:\s*var\(--accent\)\s*;/m)
  }
})

it('uses contrast-aware tokens for focus outlines, not the raw custom accent', () => {
  for (const path of [...globSync('src/components/**/*.css'), ...globSync('src/pages/**/*.css')]) {
    expect(readFileSync(path, 'utf8'), path).not.toMatch(/outline:\s*[^;]*var\(--accent\)/)
  }
})

it.each([
  ['dark', 'solid'],
  ['dark', 'mica'],
  ['dark', 'acrylic'],
  ['light', 'solid'],
  ['light', 'mica'],
  ['light', 'acrylic']
])('tints the workspace columns and the add button like the other cards in %s / %s', (theme, material) => {
  document.documentElement.dataset.theme = theme
  document.documentElement.dataset.material = material
  const expected = computedCssValue('background-color', material === 'solid' ? 'var(--card-bg)' : 'var(--mat-card)')
  const blur = material === 'solid' ? 'none' : computedCssValue('backdrop-filter', 'blur(16px) saturate(140%)')
  for (const className of ['space-column', 'spaces-overview__add']) {
    const computed = getComputedStyle(surface(className))
    expect(computed.backgroundColor, className).toBe(expected)
    expect(computed.getPropertyValue('backdrop-filter') || 'none', className).toBe(blur)
  }
})

it.each([
  ['dark', 'solid'],
  ['dark', 'mica'],
  ['dark', 'acrylic'],
  ['light', 'solid'],
  ['light', 'mica'],
  ['light', 'acrylic']
])('styles every floating surface in %s / %s', (theme, material) => {
  document.documentElement.dataset.theme = theme
  document.documentElement.dataset.material = material
  for (const className of surfaces) {
    const filter = getComputedStyle(surface(className)).getPropertyValue('backdrop-filter')
    expect(filter || 'none', className).toBe(
      material === 'solid' ? 'none' : computedCssValue('backdrop-filter', 'blur(var(--mat-blur)) saturate(var(--mat-sat))')
    )
  }
  const details = getComputedStyle(surface('details-pane'))
  expect(details.getPropertyValue('backdrop-filter') || 'none').toBe(
    material === 'solid' ? 'none' : computedCssValue('backdrop-filter', 'blur(var(--mat-blur)) saturate(var(--mat-sat))')
  )
  if (material !== 'solid') {
    expect(details.getPropertyValue('background-image')).toBe(
      computedCssValue('background-image', 'linear-gradient(var(--mat-tint), var(--mat-tint)), var(--mat-background)')
    )
  }
  const veil = getComputedStyle(document.documentElement).getPropertyValue('--mat-veil').trim()
  if (material !== 'solid') {
    expect(veil).toBe(theme === 'light' ? '#eef0f7a6' : material === 'mica' ? '#1f2026b8' : '#1c1d2499')
  }
})

it.each([
  ['dark', 'mica'],
  ['dark', 'acrylic'],
  ['light', 'mica'],
  ['light', 'acrylic']
])('removes blur across the UI with reduced transparency in %s / %s', (theme, material) => {
  document.documentElement.dataset.theme = theme
  document.documentElement.dataset.material = material
  reducedStyles.textContent = Array.from(styles.sheet?.cssRules ?? [])
    .filter((rule): rule is CSSMediaRule => rule instanceof CSSMediaRule && rule.conditionText === '(prefers-reduced-transparency: reduce)')
    .flatMap((rule) => Array.from(rule.cssRules, (child) => child.cssText))
    .join('\n')
  document.head.append(reducedStyles)
  for (const className of [
    ...surfaces,
    'app-content',
    'sidebar',
    'titlebar',
    'status-bar',
    'details-pane',
    'notification-surface',
    'breadcrumb',
    'search-box',
    'dialog-backdrop',
    'dialog-backdrop productivity-backdrop',
    'open-with-dialog__search',
    'dialog-backdrop preview-backdrop'
  ]) {
    const computed = getComputedStyle(surface(className))
    expect(computed.getPropertyValue('backdrop-filter'), className).toBe('none')
  }
  expect(getComputedStyle(document.documentElement).getPropertyValue('--mat-veil').trim()).toBe(computedCssValue('--expected', 'var(--mat-veil-hex)').trim())
})

it('keeps theme material variables on the root instead of changing them on hover', () => {
  for (const rule of Array.from(styles.sheet?.cssRules ?? [])) {
    if (!(rule instanceof CSSStyleRule) || !rule.style.getPropertyValue('--mat-veil')) continue
    expect(rule.selectorText).not.toContain(':hover')
    expect(rule.selectorText).not.toMatch(/:root[^,]*\s+:root/)
  }
})

it.each(['mica', 'acrylic'])('restores the neutral solid status bar after switching from %s', (material) => {
  document.documentElement.dataset.theme = 'dark'
  const bar = surface('status-bar')
  document.documentElement.dataset.material = material
  expect(getComputedStyle(bar).getPropertyValue('backdrop-filter')).toContain('blur(')

  document.documentElement.dataset.material = 'solid'
  const computed = getComputedStyle(bar)
  expect(computed.getPropertyValue('backdrop-filter') || 'none').toBe('none')
  const baseRule = Array.from(styles.sheet?.cssRules ?? []).find(
    (rule): rule is CSSStyleRule => rule instanceof CSSStyleRule && rule.selectorText === '.status-bar'
  )
  expect(baseRule?.style.getPropertyValue('background')).toBe('var(--status)')
  const root = getComputedStyle(document.documentElement)
  expect(root.getPropertyValue('--status')).toBe(computedCssValue('--expected', 'var(--surface)'))
  expect(root.getPropertyValue('--status-line')).toBe(computedCssValue('--expected', 'var(--line)'))
  expect(root.getPropertyValue('--status-divider')).toBe(computedCssValue('--expected', 'var(--line-strong)'))
})

it('blurs shared modal backdrops and keeps menus and modal surfaces only slightly translucent', () => {
  expect(getComputedStyle(surface('dialog-backdrop')).getPropertyValue('backdrop-filter')).toBe(
    computedCssValue('backdrop-filter', 'blur(var(--dialog-backdrop-blur))')
  )
  const modalRule = Array.from(styles.sheet?.cssRules ?? []).find(
    (rule): rule is CSSStyleRule =>
      rule instanceof CSSStyleRule &&
      rule.style.getPropertyValue('background-image') === 'linear-gradient(var(--mat-tint), var(--mat-tint)), var(--mat-background)'
  )
  expect(modalRule).toBeDefined()
  for (const selector of ['.dialog-panel', '.context-menu', '.file-context-menu', '.background-context-menu', '.dropdown']) {
    expect(modalRule?.selectorText).toContain(selector)
  }
})

it.each([
  ['dark', 'solid'],
  ['dark', 'mica'],
  ['dark', 'acrylic'],
  ['light', 'solid'],
  ['light', 'mica'],
  ['light', 'acrylic']
])('uses theme and material tokens for nested controls in %s / %s', (theme, material) => {
  document.documentElement.dataset.theme = theme
  document.documentElement.dataset.material = material
  const declaration = (selector: string, property: string) =>
    Array.from(styles.sheet?.cssRules ?? [])
      .find((rule): rule is CSSStyleRule => rule instanceof CSSStyleRule && rule.selectorText === selector)
      ?.style.getPropertyValue(property)
  for (const selector of ['.button--secondary', '.switch', '.dropdown__switch', '.pane-transfer-rail']) {
    expect(declaration(selector, 'background'), selector).toBe('var(--field-bg)')
  }
  expect(declaration('.button--primary', 'color')).toBe('var(--on-accent)')
  expect(declaration('.pane-transfer-action__direction', 'background')).toBe('var(--card-bg)')
  const root = getComputedStyle(document.documentElement)
  expect(root.getPropertyValue('color-scheme')).toBe(theme)
  expect(root.getPropertyValue('--selected')).toBe(
    computedCssValue(
      '--expected',
      material === 'solid' ? 'color-mix(in srgb, var(--accent) 24%, var(--surface))' : 'color-mix(in srgb, var(--accent) 34%, transparent)'
    )
  )
  expect(root.getPropertyValue('--accent-fg')).toBe(computedCssValue('--expected', 'color-mix(in srgb, var(--accent) 35%, var(--text))'))
  expect(root.getPropertyValue('--card-bg')).toBe(computedCssValue('--expected', material === 'solid' ? 'var(--surface-3)' : 'var(--mat-card)'))
})

it('makes fields and nested cards opaque when transparency is reduced', () => {
  document.documentElement.dataset.material = 'acrylic'
  reducedStyles.textContent = Array.from(styles.sheet?.cssRules ?? [])
    .filter((rule): rule is CSSMediaRule => rule instanceof CSSMediaRule && rule.conditionText === '(prefers-reduced-transparency: reduce)')
    .flatMap((rule) => Array.from(rule.cssRules, (child) => child.cssText))
    .join('\n')
  document.head.append(reducedStyles)
  const root = getComputedStyle(document.documentElement)
  expect(root.getPropertyValue('--field-bg')).toBe(computedCssValue('--expected', 'var(--mat-veil-hex)'))
  expect(root.getPropertyValue('--mat-card')).toBe(computedCssValue('--expected', 'var(--mat-veil-hex)'))
  expect(getComputedStyle(surface('dialog-panel open-with-dialog')).getPropertyValue('backdrop-filter')).toBe('none')
})

it.each([
  ['dark', 'mica'],
  ['dark', 'acrylic'],
  ['light', 'mica'],
  ['light', 'acrylic']
])('paints dialogs with the app material gradient in %s / %s', (theme, material) => {
  document.documentElement.dataset.theme = theme
  document.documentElement.dataset.material = material
  for (const className of ['dialog-panel tag-dialog', 'context-menu', 'file-context-menu', 'dropdown']) {
    const computed = getComputedStyle(surface(className))
    expect(computed.getPropertyValue('background-image'), className).toBe(
      computedCssValue('background-image', 'linear-gradient(var(--mat-tint), var(--mat-tint)), var(--mat-background)')
    )
    expect(computed.getPropertyValue('background-attachment'), className).toBe('fixed')
  }
  expect(getComputedStyle(document.documentElement).getPropertyValue('--overlay')).toBe(
    computedCssValue(
      '--expected',
      theme === 'light' ? 'color-mix(in srgb, #20242d 38%, transparent)' : 'color-mix(in srgb, var(--mat-veil-hex) 62%, transparent)'
    )
  )
})

it('builds every modal on the shared dialog panel', () => {
  for (const path of globSync('src/components/**/*.tsx')) {
    const source = readFileSync(path, 'utf8')
    if (!source.includes('backdropClass=') || path.includes('base/Dialog')) continue
    expect(source, path).toContain('dialog-panel')
  }
})

it('keeps material selectors out of component stylesheets', () => {
  for (const path of globSync('src/components/**/*.css')) {
    expect(readFileSync(path, 'utf8'), path).not.toContain('data-material')
  }
})
