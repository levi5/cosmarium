import type { CSSProperties } from 'react'
import type { Space } from '../stores/spaceStore'

export function spaceLabel(space: Space, index: number, fallback: string): string {
  return space.name.trim() || `${fallback} ${index + 1}`
}

export function spaceStyle(space: Space): CSSProperties {
  return space.color ? ({ '--space': space.color } as CSSProperties) : {}
}
