import { useEffect, useMemo, useRef, useState } from 'react'
import { getDragPayload, isInternalDrag, markDropTarget } from '../../lib/dnd'
import { createTranslator, type TranslationKey } from '../../lib/i18n'
import { manualPathsForSection, pathsForSection, type TagSection, useOrganizer } from '../../lib/organizer'
import { usePreferences } from '../../lib/preferences'
import { compileFilter, entryName, FILTER_MODES, type FilterMode } from '../../lib/sectionFilter'
import { Button } from '../base/Button'
import { Dialog } from '../base/Dialog'
import { Icon } from '../base/Icon'
import { MultiSelect } from '../base/MultiSelect'
import '../TagDialog/styles.css'

const FILTER_MODE_LABELS: Record<FilterMode, TranslationKey> = {
  text: 'sectionFilterText',
  glob: 'sectionFilterGlob',
  regex: 'sectionFilterRegex'
}
const FILTER_MODE_PLACEHOLDERS: Record<FilterMode, TranslationKey> = {
  text: 'sectionFilterTextHint',
  glob: 'sectionFilterGlobHint',
  regex: 'sectionFilterRegexHint'
}

function sectionEmptyKey(section: TagSection): TranslationKey {
  if (section.tagIds.length === 0 && (section.paths ?? []).length === 0) return 'tagSectionPickTags'
  if (section.filter?.value.trim()) return 'tagSectionFilteredOut'
  return 'tagSectionEmpty'
}

export function TaggedSections({ onOpen }: { onOpen: (path: string) => void }) {
  const { language } = usePreferences()
  const t = useMemo(() => createTranslator(language), [language])
  const { tags, tagSections, taggedPaths, activeSpaceId, saveTagSection, removeTagSection, addToSection, removeFromSection } = useOrganizer()
  const [editing, setEditing] = useState<Partial<TagSection> | null>(null)
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  const [dropSection, setDropSection] = useState<string | null>(null)
  const filterBroken = Boolean(editing?.filter?.value.trim()) && compileFilter(editing?.filter) === null
  const [draft, setDraft] = useState<string | null>(null)
  const draftRef = useRef<HTMLInputElement>(null)
  const closed = useRef(false)

  const tagOptions = useMemo(() => tags.map((tag) => ({ id: tag.id, label: tag.name, icon: tag.icon, emoji: tag.emoji, color: tag.color })), [tags])

  const drafting = draft !== null
  const resolved = useMemo(
    () => tagSections.map((section) => ({ section, paths: pathsForSection(section, taggedPaths), manual: manualPathsForSection(section, taggedPaths) })),
    [tagSections, taggedPaths]
  )
  useEffect(() => {
    if (drafting) draftRef.current?.focus()
  }, [drafting])

  const startDraft = () => {
    closed.current = false
    setDraft('')
  }
  const closeDraft = (save: boolean) => {
    if (closed.current) return
    closed.current = true
    const name = draft?.trim()
    if (save && name) saveTagSection({ name, tagIds: [] })
    setDraft(null)
  }

  return (
    <>
      {draft === null ? (
        <button type="button" className="nav-item nav-add-section" onClick={startDraft}>
          <span className="nav-icon">
            <Icon name="plus" size={16} />
          </span>
          <span className="nav-item__label">{t('addTagSection')}</span>
        </button>
      ) : (
        <div className="nav-item nav-add-section nav-add-section--editing">
          <span className="nav-icon">
            <Icon name="plus" size={16} />
          </span>
          <input
            ref={draftRef}
            className="nav-add-section__input awaiting-name"
            data-typed={draft ? 'true' : 'false'}
            aria-label={t('tagSectionName')}
            placeholder={t('tagSectionName')}
            maxLength={128}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => closeDraft(true)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                closeDraft(true)
              }
              if (event.key === 'Escape') {
                event.preventDefault()
                closeDraft(false)
              }
            }}
          />
        </div>
      )}
      {resolved.map(({ section, paths, manual }) => {
        return (
          <div className="nav-section" key={section.id}>
            <div className={`nav-section-header ${dropSection === section.id ? 'is-drop-target' : ''}`}>
              <button
                type="button"
                className="nav-heading"
                aria-expanded={!collapsed[section.id]}
                title={section.name}
                data-native-drop-section={section.id}
                onClick={() => setCollapsed((current) => ({ ...current, [section.id]: !current[section.id] }))}
                onDragOver={(event) => {
                  if (!isInternalDrag(event)) return
                  event.preventDefault()
                  markDropTarget(event, true)
                  if (dropSection !== section.id) setDropSection(section.id)
                }}
                onDragLeave={() => setDropSection((current) => (current === section.id ? null : current))}
                onDrop={(event) => {
                  const payload = getDragPayload(event)
                  setDropSection(null)
                  if (!payload) return
                  event.preventDefault()
                  event.stopPropagation()
                  addToSection(section.id, payload.paths)
                  setCollapsed((current) => ({ ...current, [section.id]: false }))
                }}
              >
                <span className="nav-heading__label">
                  {section.name} ({paths.length})
                </span>
                <Icon name="chevronDown" size={12} />
              </button>
              <button type="button" className="nav-section-edit" aria-label={`${t('editTagSection')}: ${section.name}`} onClick={() => setEditing(section)}>
                <Icon name="settings" size={14} />
              </button>
            </div>
            {!collapsed[section.id] && (
              <div className="nav-section__items">
                {paths.length === 0 && <p className="nav-section-empty">{t(sectionEmptyKey(section))}</p>}
                {paths.map((path) => (
                  <div className="nav-item-row" key={path}>
                    <button type="button" className="nav-item" title={path} onClick={() => onOpen(path)}>
                      <span className="nav-icon">
                        <Icon name={manual.has(path) ? 'pin' : 'tag'} size={16} />
                      </span>
                      <span className="nav-item__label">{entryName(path)}</span>
                    </button>
                    {manual.has(path) && (
                      <button
                        type="button"
                        className="nav-item-action"
                        aria-label={`${t('removeFromSection')}: ${entryName(path)}`}
                        title={t('removeFromSection')}
                        onClick={() => removeFromSection(section.id, path)}
                      >
                        <Icon name="close" size={12} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      })}
      {editing && (
        <Dialog backdropClass="tag-backdrop" dismissLabel={t(editing.id ? 'editTagSection' : 'addTagSection')} onClose={() => setEditing(null)}>
          <form
            className="tag-dialog tag-section-dialog"
            onSubmit={(event) => {
              event.preventDefault()
              if (!editing.name?.trim() || filterBroken) return
              saveTagSection({ ...editing, name: editing.name, tagIds: editing.tagIds || [], spaceId: editing.spaceId })
              setEditing(null)
            }}
          >
            <div className="tag-dialog__top">
              <strong className="tag-section-title">
                <span className="tag-section-title__icon" aria-hidden="true">
                  <Icon name="folder" size={16} />
                </span>
                {t(editing.id ? 'editTagSection' : 'addTagSection')}
              </strong>
              <button type="button" aria-label={t('close')} title={t('close')} onClick={() => setEditing(null)}>
                <Icon name="close" size={14} />
              </button>
            </div>
            <div className="tag-section-group">
              <div className="tag-section-field">
                <span className="tag-section-field__icon" aria-hidden="true">
                  <Icon name="rename" size={14} />
                </span>
                <input
                  autoFocus
                  aria-label={t('tagSectionName')}
                  placeholder={t('tagSectionName')}
                  maxLength={128}
                  value={editing.name || ''}
                  onChange={(event) => setEditing({ ...editing, name: event.target.value })}
                />
              </div>
              <p className="tag-section-hint">{t('tagSectionHint')}</p>
            </div>
            <fieldset className="tag-section-filter">
              <legend>
                <span className="tag-section-legend__icon" aria-hidden="true">
                  <Icon name="search" size={13} />
                </span>
                {t('sectionFilter')}
              </legend>
              <div className="tag-section-filter__row">
                <span className="tag-section-select">
                  <select
                    aria-label={t('sectionFilterMode')}
                    value={editing.filter?.mode || 'text'}
                    onChange={(event) => setEditing({ ...editing, filter: { mode: event.target.value as FilterMode, value: editing.filter?.value || '' } })}
                  >
                    {FILTER_MODES.map((mode) => (
                      <option key={mode} value={mode}>
                        {t(FILTER_MODE_LABELS[mode])}
                      </option>
                    ))}
                  </select>
                  <span className="tag-section-select__arrow" aria-hidden="true">
                    <Icon name="chevronDown" size={13} />
                  </span>
                </span>
                <input
                  aria-label={t('sectionFilterValue')}
                  aria-invalid={filterBroken ? true : undefined}
                  placeholder={t(FILTER_MODE_PLACEHOLDERS[editing.filter?.mode || 'text'])}
                  maxLength={200}
                  value={editing.filter?.value || ''}
                  onChange={(event) => setEditing({ ...editing, filter: { mode: editing.filter?.mode || 'text', value: event.target.value } })}
                />
              </div>
              {filterBroken && (
                <p className="tag-section-error" role="alert">
                  {t('sectionFilterInvalid')}
                </p>
              )}
            </fieldset>
            <fieldset className="tag-section-filter tag-section-scope">
              <legend>
                <span className="tag-section-legend__icon" aria-hidden="true">
                  <Icon name="grid" size={13} />
                </span>
                {t('sectionScope')}
              </legend>
              <span className="tag-section-select tag-section-select--wide">
                <select
                  aria-label={t('sectionScope')}
                  value={editing.spaceId ? 'space' : 'all'}
                  onChange={(event) => setEditing({ ...editing, spaceId: event.target.value === 'all' ? undefined : activeSpaceId })}
                >
                  <option value="space">{t('sectionScopeSpace')}</option>
                  <option value="all">{t('sectionScopeAll')}</option>
                </select>
                <span className="tag-section-select__arrow" aria-hidden="true">
                  <Icon name="chevronDown" size={13} />
                </span>
              </span>
            </fieldset>
            <fieldset className="tag-section-options">
              <legend>
                <span className="tag-section-legend__icon" aria-hidden="true">
                  <Icon name="tag" size={13} />
                </span>
                {t('tagsTitle')}
              </legend>
              <MultiSelect
                options={tagOptions}
                selected={editing.tagIds || []}
                onChange={(tagIds) => setEditing({ ...editing, tagIds })}
                searchLabel={t('searchTags')}
                clearLabel={t('clearSearch')}
                removeLabel={t('unselectTag')}
                emptyLabel={t('tagSectionNoTags')}
                noResultsLabel={t('tagSectionNoTagMatch')}
              />
            </fieldset>
            <div className="tag-dialog__actions tag-section-actions">
              {editing.id && (
                <Button
                  type="button"
                  variant="secondary"
                  className="tag-section-actions__remove"
                  aria-label={t('removeTagSection')}
                  title={t('removeTagSection')}
                  onClick={() => {
                    if (editing.id) removeTagSection(editing.id)
                    setEditing(null)
                  }}
                >
                  <Icon name="trash" size={15} />
                </Button>
              )}
              <Button type="button" variant="secondary" onClick={() => setEditing(null)}>
                <Icon name="close" size={14} />
                {t('cancel')}
              </Button>
              <Button type="submit" variant="confirm" disabled={!editing.name?.trim() || filterBroken}>
                <Icon name="check" size={14} />
                {t('save')}
              </Button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  )
}
