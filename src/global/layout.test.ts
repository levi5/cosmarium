import { readFileSync } from 'node:fs'
import { afterEach, expect, it } from 'vitest'

let sheet: HTMLStyleElement | undefined
afterEach(() => sheet?.remove())

it.each(['PromptDialog', 'ConfirmDialog', 'TagDialog', 'PropertiesDialog'])('keeps %s scrollable within short viewports', (component) => {
  sheet = document.createElement('style')
  sheet.textContent = [`src/components/${component}/styles.css`, 'src/components/base/Dialog/styles.css'].map((path) => readFileSync(path, 'utf8')).join('\n')
  document.head.append(sheet)
  const ruleFor = (selector: string) =>
    Array.from(sheet?.sheet?.cssRules ?? []).find((item): item is CSSStyleRule => item instanceof CSSStyleRule && item.selectorText === selector)
  const selector = `.${component.replace(/[A-Z]/g, (letter, index) => `${index ? '-' : ''}${letter.toLowerCase()}`)}`
  const rule = ruleFor(selector)
  const maxHeight = rule?.style.getPropertyValue('max-height') || ruleFor('.dialog-panel')?.style.getPropertyValue('max-height')
  expect(maxHeight).toContain('100dvh')
  expect(rule?.style.getPropertyValue('overflow-y') || rule?.style.getPropertyValue('overflow')).toBe('auto')
})

it('honors reduced motion across component and inline animations', () => {
  sheet = document.createElement('style')
  sheet.textContent = readFileSync('src/global/reset.css', 'utf8')
  document.head.append(sheet)
  const media = Array.from(sheet.sheet?.cssRules ?? []).find(
    (rule): rule is CSSMediaRule => rule instanceof CSSMediaRule && rule.conditionText === '(prefers-reduced-motion: reduce)'
  )
  const rule = media?.cssRules[0] as CSSStyleRule | undefined
  expect(rule?.style.getPropertyValue('animation-duration')).toBe('0.01ms')
  expect(rule?.style.getPropertyPriority('animation-duration')).toBe('important')
  expect(rule?.style.getPropertyValue('animation-delay')).toBe('0ms')
  expect(rule?.style.getPropertyValue('transition-duration')).toBe('0.01ms')
})
