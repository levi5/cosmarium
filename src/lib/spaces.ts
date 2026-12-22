import type { Space } from '../stores/spaceStore'

export function spaceLabel(space: Space, index: number, fallback: string): string {
  return space.name.trim() || `${fallback} ${index + 1}`
}
