import { type IconName, Icon } from '../base/Icon'

/** Tags created before icons existed only carry an emoji, so both shapes have to render. */
export type GlyphSource = { icon?: IconName | null; emoji?: string }

export function TagGlyph({ tag, size = 13 }: { tag: GlyphSource; size?: number }) {
  if (tag.icon) return <Icon name={tag.icon} size={size} />
  return <>{tag.emoji ?? ''}</>
}

/** Prefix for plain-text labels: icons have no textual form, emojis do. */
export function tagTextLabel(tag: GlyphSource & { name: string }): string {
  return tag.icon ? tag.name : `${tag.emoji ?? ''} ${tag.name}`.trim()
}
