import { type IconName, Icon } from '../base/Icon'

export type GlyphSource = { icon?: IconName | null; emoji?: string }

export function TagGlyph({ tag, size = 13 }: { tag: GlyphSource; size?: number }) {
  if (tag.icon) return <Icon name={tag.icon} size={size} />
  return <>{tag.emoji ?? ''}</>
}

export function tagTextLabel(tag: GlyphSource & { name: string }): string {
  return tag.icon ? tag.name : `${tag.emoji ?? ''} ${tag.name}`.trim()
}
