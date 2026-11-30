// Resolve expectations through the same CSS engine as the element under test.
// Older jsdom versions leave var() references unresolved in computed styles.
export function computedCssValue(property: string, value: string) {
  const probe = document.createElement('div')
  probe.className = 'css-value-probe'
  const styles = document.createElement('style')
  styles.textContent = `.css-value-probe { ${property}: ${value}; }`
  document.head.append(styles)
  document.body.append(probe)
  try {
    return getComputedStyle(probe).getPropertyValue(property)
  } finally {
    probe.remove()
    styles.remove()
  }
}
