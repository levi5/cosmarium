import { type FormEvent, useMemo, useState } from 'react'
import { TAG_COLORS, TAG_EMOJIS } from '../../constants/files'
import { foldText } from '../../lib/format'
import { createTranslator } from '../../lib/i18n'
import type { Tag } from '../../lib/organizer'
import { usePreferences } from '../../lib/preferences'
import { Button } from '../base/Button'
import { Icon, type IconName } from '../base/Icon'
import './styles.css'
import { Dialog } from '../base/Dialog'
import { IconPicker } from '../base/IconPicker'
import { TagGlyph } from '../TagGlyph'

const SEARCH_THRESHOLD = 8

type Labels = { create: string; edit: string; name: string; cancel: string; save: string; deleteTag: string; unassignTag: string; deleteTagConfirm: string }
export type TagAssignment = 'none' | 'some' | 'all'
type Props = {
  tags: Tag[]
  labels: Labels
  targetSummary?: string
  assignmentOf?: (tagId: string) => TagAssignment
  usageOf?: (tagId: string) => number
  usageTitle?: (count: number) => string
  onAssign?: (tagId: string) => void
  onUnassign?: (tagId: string) => void
  onDeleteTag: (tagId: string) => void
  onCreate: (tag: Omit<Tag, 'id'>) => void
  onUpdate: (tagId: string, tag: Omit<Tag, 'id'>) => void
  onClose: () => void
}

export function TagDialog({
  tags,
  labels,
  targetSummary,
  assignmentOf,
  usageOf,
  usageTitle,
  onAssign,
  onUnassign,
  onDeleteTag,
  onCreate,
  onUpdate,
  onClose
}: Props) {
  const managing = !onAssign
  const { language } = usePreferences()
  const translateText = createTranslator(language)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [color, setColor] = useState<string>(TAG_COLORS[0])
  const [emoji, setEmoji] = useState<string>(TAG_EMOJIS[0])
  const [icon, setIcon] = useState<IconName | null>(null)
  const [query, setQuery] = useState('')
  const isCustomColor = !(TAG_COLORS as readonly string[]).includes(color)
  const needle = foldText(query.trim())
  const visibleTags = useMemo(() => (needle ? tags.filter((tag) => foldText(tag.name).includes(needle)) : tags), [tags, needle])
  const reset = () => {
    setEditingId(null)
    setName('')
    setColor(TAG_COLORS[0])
    setEmoji(TAG_EMOJIS[0])
    setIcon(null)
  }
  const edit = (tag: Tag) => {
    setEditingId(tag.id)
    setName(tag.name)
    setColor(tag.color)
    setEmoji(tag.emoji)
    setIcon(tag.icon ?? null)
  }
  const save = (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) return
    const draft = { name: name.trim(), color, emoji, icon: icon ?? undefined }
    if (editingId) {
      onUpdate(editingId, draft)
      reset()
      return
    }
    onCreate(draft)
  }
  return (
    <Dialog backdropClass="tag-backdrop" dismissLabel={labels.cancel} onClose={onClose}>
      <form className="dialog-panel tag-dialog" onSubmit={save} onMouseDown={(event) => event.stopPropagation()}>
        <div className="tag-dialog__top">
          <strong>{editingId ? labels.edit : labels.create}</strong>
          {targetSummary && <span className="tag-dialog__targets">{targetSummary}</span>}
          <button type="button" className="dialog-close" onClick={onClose} aria-label={labels.cancel}>
            <Icon name="close" size={14} />
          </button>
        </div>
        {tags.length > SEARCH_THRESHOLD && (
          <div className="tag-dialog__search">
            <span className="tag-dialog__search-icon" aria-hidden="true">
              <Icon name="search" size={13} />
            </span>
            <input
              type="search"
              aria-label={translateText('searchTags')}
              placeholder={translateText('searchTags')}
              maxLength={80}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape' && query) {
                  event.preventDefault()
                  event.stopPropagation()
                  setQuery('')
                }
              }}
            />
            {query && (
              <button
                type="button"
                className="tag-dialog__search-clear"
                aria-label={translateText('clearSearch')}
                title={translateText('clearSearch')}
                onClick={() => setQuery('')}
              >
                <Icon name="close" size={11} />
              </button>
            )}
          </div>
        )}
        {tags.length > 0 && visibleTags.length === 0 && <p className="tag-dialog__empty">{translateText('tagSectionNoTagMatch')}</p>}
        {visibleTags.length > 0 && (
          <div className="tag-dialog__existing">
            {visibleTags.map((tag) => {
              const assignment = assignmentOf?.(tag.id) ?? 'none'
              return (
                <span
                  className={`tag-chip tag-chip--${assignment}${editingId === tag.id ? ' is-editing' : ''}`}
                  key={tag.id}
                  style={{ '--tag-color': editingId === tag.id ? color : tag.color } as React.CSSProperties}
                >
                  <button
                    type="button"
                    className="tag-chip__assign"
                    aria-pressed={managing ? editingId === tag.id : assignment === 'all'}
                    onClick={() => (onAssign ? onAssign(tag.id) : editingId === tag.id ? reset() : edit(tag))}
                  >
                    <span className="tag-chip__glyph">
                      <TagGlyph tag={editingId === tag.id ? { icon, emoji } : tag} />
                    </span>
                    {editingId === tag.id ? name || tag.name : tag.name}
                    {usageOf && (
                      <span className="tag-chip__count" title={usageTitle?.(usageOf(tag.id))}>
                        {usageOf(tag.id)}
                      </span>
                    )}
                    {assignment !== 'none' && (
                      <span className={`tag-chip__state tag-chip__state--${assignment}`} aria-hidden="true">
                        {assignment === 'all' ? <Icon name="check" size={10} /> : '–'}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    className="tag-chip__edit"
                    onClick={() => (editingId === tag.id ? reset() : edit(tag))}
                    aria-pressed={editingId === tag.id}
                    aria-label={`${labels.edit}: ${tag.name}`}
                    title={`${labels.edit}: ${tag.name}`}
                  >
                    <Icon name="rename" size={11} />
                  </button>
                  {onUnassign && (
                    <button
                      type="button"
                      className="tag-chip__remove"
                      onClick={() => onUnassign(tag.id)}
                      aria-label={`${labels.unassignTag}: ${tag.name}`}
                      title={`${labels.unassignTag}: ${tag.name}`}
                    >
                      <Icon name="close" size={11} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="tag-chip__delete"
                    onClick={() => onDeleteTag(tag.id)}
                    aria-label={`${labels.deleteTagConfirm}: ${tag.name}`}
                    title={`${labels.deleteTagConfirm}: ${tag.name}`}
                  >
                    <Icon name="trash" size={11} />
                  </button>
                </span>
              )
            })}
          </div>
        )}
        <input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder={labels.name} />
        <div className="tag-dialog__choices">
          <div>
            {TAG_EMOJIS.map((item) => (
              <button
                type="button"
                key={item}
                className={!icon && emoji === item ? 'selected' : ''}
                onClick={() => {
                  setEmoji(item)
                  setIcon(null)
                }}
                aria-label={item}
              >
                {item}
              </button>
            ))}
          </div>
          <div>
            {TAG_COLORS.map((item) => (
              <button
                type="button"
                key={item}
                className={`tag-color ${color === item ? 'selected' : ''}`}
                style={{ background: item }}
                onClick={() => setColor(item)}
                aria-label={item}
              />
            ))}
            <label
              className={`tag-color tag-color--custom ${isCustomColor ? 'selected' : ''}`}
              style={isCustomColor ? { background: color } : undefined}
              title={translateText('customColor')}
              aria-label={translateText('customColor')}
            >
              {!isCustomColor && <Icon name="plus" size={12} />}
              <input type="color" value={/^#[0-9a-fA-F]{6}$/.test(color) ? color : TAG_COLORS[0]} onChange={(event) => setColor(event.target.value)} />
            </label>
          </div>
        </div>
        <fieldset className="tag-dialog__icons">
          <legend>{translateText('tagIcon')}</legend>
          <IconPicker
            value={icon}
            searchLabel={translateText('searchIcon')}
            noResultsLabel={translateText('noIconMatch')}
            clearLabel={translateText('clearSearch')}
            onSelect={(picked) => setIcon(picked === icon ? null : picked)}
          />
        </fieldset>
        <div className="tag-dialog__actions">
          <Button type="button" variant="ghost" onClick={() => (editingId ? reset() : onClose())}>
            {labels.cancel}
          </Button>
          <Button type="submit" variant="primary">
            {labels.save}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
