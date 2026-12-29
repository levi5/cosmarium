import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useVirtualList } from '../../hooks/useVirtualList'
import { getDragPayload, isInternalDrag, markDropTarget } from '../../lib/dnd'
import { foldText } from '../../lib/format'
import { createTranslator, type TranslationKey, type Translator } from '../../lib/i18n'
import { manualPathsForSection, pathsForSection, type TagSection, useOrganizer } from '../../lib/organizer'
import { usePreferences } from '../../lib/preferences'
import { compileFilter, entryName, FILTER_MODES, type FilterMode } from '../../lib/sectionFilter'
import { pathLabel, usePathAliasStore } from '../../stores/pathAliasStore'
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

const ROW_HEIGHT = 30
const VIRTUALIZE_THRESHOLD = 40
const NAVIGATION_KEYS = new Set(['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'])
const SEARCH_SECTIONS = 3
const SEARCH_ITEMS = 50

function sectionEmptyKey(section: TagSection): TranslationKey {
  if (section.tagIds.length === 0 && (section.paths ?? []).length === 0) return 'tagSectionPickTags'
  if (section.filter?.value.trim()) return 'tagSectionFilteredOut'
  return 'tagSectionEmpty'
}

type RowProps = {
  section: TagSection
  paths: string[]
  manual: Set<string>
  aliases: Record<string, string>
  total: number
  collapsed: boolean
  dropping: boolean
  translate: Translator
  onToggle: (id: string) => void
  onEdit: (section: TagSection) => void
  onOpen: (path: string) => void
  onRemove: (sectionId: string, path: string) => void
  onAlias: (path: string, value: string) => void
  onDrop: (sectionId: string, paths: string[]) => void
  onDropTarget: (id: string, leaving?: boolean) => void
}

const SectionRow = memo(function SectionRow({
  section,
  paths,
  manual,
  aliases,
  total,
  collapsed,
  dropping,
  translate,
  onToggle,
  onEdit,
  onOpen,
  onRemove,
  onAlias,
  onDrop,
  onDropTarget
}: RowProps) {
  const windowed = !collapsed && paths.length > VIRTUALIZE_THRESHOLD
  const { window: range, scrollRef, onScroll } = useVirtualList({ count: paths.length, itemHeight: ROW_HEIGHT, enabled: windowed })
  const visible = windowed ? paths.slice(range.start, range.start + range.count) : paths
  const count = paths.length === total ? String(total) : `${paths.length}/${total}`
  const pendingFocus = useRef<number | null>(null)
  const [aliasPath, setAliasPath] = useState<string | null>(null)
  const [aliasDraft, setAliasDraft] = useState('')
  const aliasClosed = useRef(false)
  const aliasRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (aliasPath) aliasRef.current?.focus()
  }, [aliasPath])

  const startAlias = (path: string) => {
    aliasClosed.current = false
    setAliasDraft(aliases[path] ?? '')
    setAliasPath(path)
  }
  const closeAlias = (path: string, save: boolean) => {
    if (aliasClosed.current) return
    aliasClosed.current = true
    if (save) onAlias(path, aliasDraft)
    setAliasPath(null)
    setAliasDraft('')
  }

  useEffect(() => {
    const index = pendingFocus.current
    if (index === null) return
    const node = scrollRef.current?.querySelector<HTMLElement>(`[data-row-index="${index}"] .nav-item`)
    if (!node) return
    pendingFocus.current = null
    node.focus()
  })

  const navigate = (event: React.KeyboardEvent) => {
    if (!windowed || !NAVIGATION_KEYS.has(event.key)) return
    const element = scrollRef.current
    const row = (event.target as HTMLElement).closest<HTMLElement>('[data-row-index]')
    if (!element || !row) return
    const current = Number(row.dataset.rowIndex)
    const page = Math.max(1, Math.floor(element.clientHeight / ROW_HEIGHT) - 1)
    const moves: Record<string, number> = {
      ArrowDown: current + 1,
      ArrowUp: current - 1,
      PageDown: current + page,
      PageUp: current - page,
      Home: 0,
      End: paths.length - 1
    }
    const next = Math.max(0, Math.min(paths.length - 1, moves[event.key]))
    if (next === current) return
    event.preventDefault()
    const top = next * ROW_HEIGHT
    element.scrollTop = top < element.scrollTop ? top : Math.max(element.scrollTop, top + ROW_HEIGHT - element.clientHeight)
    onScroll()
    const node = element.querySelector<HTMLElement>(`[data-row-index="${next}"] .nav-item`)
    if (node) node.focus()
    else pendingFocus.current = next
  }

  return (
    <div className="nav-section">
      <div className={`nav-section-header ${dropping ? 'is-drop-target' : ''}`}>
        <button
          type="button"
          className="nav-heading"
          aria-expanded={!collapsed}
          title={section.name}
          data-native-drop-section={section.id}
          onClick={() => onToggle(section.id)}
          onDragOver={(event) => {
            if (!isInternalDrag(event)) return
            event.preventDefault()
            markDropTarget(event, true)
            onDropTarget(section.id)
          }}
          onDragLeave={() => onDropTarget(section.id, true)}
          onDrop={(event) => {
            const payload = getDragPayload(event)
            onDropTarget(section.id, true)
            if (!payload) return
            event.preventDefault()
            event.stopPropagation()
            onDrop(section.id, payload.paths)
          }}
        >
          <span className="nav-heading__label">
            {section.name} ({count})
          </span>
          <Icon name="chevronDown" size={12} />
        </button>
        <button type="button" className="nav-section-edit" aria-label={`${translate('editTagSection')}: ${section.name}`} onClick={() => onEdit(section)}>
          <Icon name="settings" size={14} />
        </button>
      </div>
      {!collapsed && (
        <div ref={scrollRef} className={`nav-section__items ${windowed ? 'nav-section__items--windowed' : ''}`} onScroll={windowed ? onScroll : undefined}>
          {paths.length === 0 && <p className="nav-section-empty">{translate(sectionEmptyKey(section))}</p>}
          {range.paddingTop > 0 && <div className="nav-section__spacer" style={{ height: range.paddingTop }} aria-hidden="true" />}
          {visible.map((path, index) => {
            const label = pathLabel(path, aliases)
            const pinned = manual.has(path)
            const editingAlias = aliasPath === path
            return (
              <div
                className={`nav-item-row ${pinned ? 'nav-item-row--tagged' : ''} ${editingAlias ? 'nav-item-row--aliasing' : ''}`}
                key={path}
                data-row-index={range.start + index}
              >
                {editingAlias ? (
                  <div className="nav-item nav-item--alias-edit">
                    <span className="nav-icon">
                      <Icon name="rename" size={16} />
                    </span>
                    <input
                      ref={aliasRef}
                      className="nav-item-alias-input"
                      aria-label={`${translate('itemAlias')}: ${entryName(path)}`}
                      placeholder={translate('itemAliasHint')}
                      maxLength={128}
                      value={aliasDraft}
                      onChange={(event) => setAliasDraft(event.target.value)}
                      onBlur={() => closeAlias(path, true)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault()
                          closeAlias(path, true)
                        }
                        if (event.key === 'Escape') {
                          event.preventDefault()
                          event.stopPropagation()
                          closeAlias(path, false)
                        }
                      }}
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    className="nav-item"
                    title={aliases[path] ? `${aliases[path]} — ${path}` : path}
                    onClick={() => onOpen(path)}
                    onKeyDown={navigate}
                  >
                    <span className="nav-icon">
                      <Icon name={pinned ? 'pin' : 'tag'} size={16} />
                    </span>
                    <span className="nav-item__label">{label}</span>
                  </button>
                )}
                {!editingAlias && (
                  <button
                    type="button"
                    className="nav-item-action nav-item-action--alias"
                    aria-label={`${translate('itemAlias')}: ${label}`}
                    title={translate('itemAlias')}
                    onClick={() => startAlias(path)}
                  >
                    <Icon name="rename" size={12} />
                  </button>
                )}
                {pinned && !editingAlias && (
                  <button
                    type="button"
                    className="nav-item-action"
                    aria-label={`${translate('removeFromSection')}: ${label}`}
                    title={translate('removeFromSection')}
                    onClick={() => onRemove(section.id, path)}
                  >
                    <Icon name="close" size={12} />
                  </button>
                )}
              </div>
            )
          })}
          {range.paddingBottom > 0 && <div className="nav-section__spacer" style={{ height: range.paddingBottom }} aria-hidden="true" />}
        </div>
      )}
    </div>
  )
})

export function TaggedSections({ onOpen }: { onOpen: (path: string) => void }) {
  const { language } = usePreferences()
  const translate = useMemo(() => createTranslator(language), [language])
  const { tags, tagSections, tagIndex, activeSpaceId, saveTagSection, removeTagSection, addToSection, removeFromSection } = useOrganizer()
  const [editing, setEditing] = useState<Partial<TagSection> | null>(null)
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  const [dropSection, setDropSection] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const aliases = usePathAliasStore((state) => state.aliases)
  const setPathAlias = usePathAliasStore((state) => state.setAlias)
  const filterBroken = Boolean(editing?.filter?.value.trim()) && compileFilter(editing?.filter) === null
  const [draft, setDraft] = useState<string | null>(null)
  const draftRef = useRef<HTMLInputElement>(null)
  const closed = useRef(false)

  const drafting = draft !== null
  const needle = foldText(query.trim())
  const resolved = useMemo(
    () => tagSections.map((section) => ({ section, paths: pathsForSection(section, tagIndex), manual: manualPathsForSection(section, tagIndex) })),
    [tagSections, tagIndex]
  )
  const folded = useRef(new Map<string, string>())
  const matching = useMemo(() => {
    if (!needle) return resolved.map((entry) => ({ ...entry, matched: entry.paths }))
    const cache = folded.current
    const foldName = (path: string) => {
      const alias = aliases[path]
      if (alias) return foldText(`${alias} ${entryName(path)}`)
      const hit = cache.get(path)
      if (hit !== undefined) return hit
      const value = foldText(entryName(path))
      cache.set(path, value)
      return value
    }
    return resolved
      .map((entry) => {
        const nameHit = foldText(entry.section.name).includes(needle)
        const matched = nameHit ? entry.paths : entry.paths.filter((path) => foldName(path).includes(needle))
        return { ...entry, matched, nameHit }
      })
      .filter((entry) => entry.nameHit || entry.matched.length > 0)
  }, [resolved, needle, aliases])
  const items = useMemo(() => resolved.reduce((sum, entry) => sum + entry.paths.length, 0), [resolved])
  const searchable = tagSections.length >= SEARCH_SECTIONS || items > SEARCH_ITEMS

  const collapsedRef = useRef(collapsed)
  collapsedRef.current = collapsed
  const beforeSearch = useRef<Record<string, boolean> | null>(null)

  useEffect(() => {
    if (drafting) draftRef.current?.focus()
  }, [drafting])

  useEffect(() => {
    if (needle) {
      if (!beforeSearch.current) {
        beforeSearch.current = collapsedRef.current
        setCollapsed({})
      }
      return
    }
    if (beforeSearch.current) {
      setCollapsed(beforeSearch.current)
      beforeSearch.current = null
    }
  }, [needle])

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

  const toggleSection = useCallback((id: string) => setCollapsed((current) => ({ ...current, [id]: !current[id] })), [])
  const dropOnSection = useCallback(
    (sectionId: string, paths: string[]) => {
      addToSection(sectionId, paths)
      setCollapsed((current) => ({ ...current, [sectionId]: false }))
    },
    [addToSection]
  )
  const markDrop = useCallback(
    (id: string, leaving?: boolean) => setDropSection((current) => (leaving ? (current === id ? null : current) : current === id ? current : id)),
    []
  )
  const edit = useCallback((section: TagSection) => setEditing(section), [])

  const tagOptions = useMemo(() => tags.map((tag) => ({ id: tag.id, label: tag.name, icon: tag.icon, emoji: tag.emoji, color: tag.color })), [tags])

  return (
    <>
      {draft === null ? (
        <button type="button" className="nav-item nav-add-section" onClick={startDraft}>
          <span className="nav-icon">
            <Icon name="plus" size={16} />
          </span>
          <span className="nav-item__label">{translate('addTagSection')}</span>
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
            aria-label={translate('tagSectionName')}
            placeholder={translate('tagSectionName')}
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
      {searchable && (
        <div className="nav-section-search">
          <span className="nav-section-search__icon" aria-hidden="true">
            <Icon name="search" size={13} />
          </span>
          <input
            type="search"
            aria-label={translate('searchSections')}
            placeholder={translate('searchSections')}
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
              className="nav-section-search__clear"
              aria-label={translate('clearSearch')}
              title={translate('clearSearch')}
              onClick={() => setQuery('')}
            >
              <Icon name="close" size={11} />
            </button>
          )}
        </div>
      )}
      {needle && matching.length === 0 && <p className="nav-section-empty nav-section-empty--search">{translate('sectionsNoMatch')}</p>}
      {matching.map(({ section, matched, manual, paths }) => (
        <SectionRow
          key={section.id}
          section={section}
          paths={matched}
          manual={manual}
          aliases={aliases}
          total={paths.length}
          collapsed={Boolean(collapsed[section.id])}
          dropping={dropSection === section.id}
          translate={translate}
          onToggle={toggleSection}
          onEdit={edit}
          onOpen={onOpen}
          onRemove={removeFromSection}
          onAlias={setPathAlias}
          onDrop={dropOnSection}
          onDropTarget={markDrop}
        />
      ))}
      {editing && (
        <Dialog backdropClass="tag-backdrop" dismissLabel={translate(editing.id ? 'editTagSection' : 'addTagSection')} onClose={() => setEditing(null)}>
          <form
            className="dialog-panel tag-dialog tag-section-dialog"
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
                {translate(editing.id ? 'editTagSection' : 'addTagSection')}
              </strong>
              <button type="button" className="dialog-close" aria-label={translate('close')} title={translate('close')} onClick={() => setEditing(null)}>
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
                  aria-label={translate('tagSectionName')}
                  placeholder={translate('tagSectionName')}
                  maxLength={128}
                  value={editing.name || ''}
                  onChange={(event) => setEditing({ ...editing, name: event.target.value })}
                />
              </div>
              <p className="tag-section-hint">{translate('tagSectionHint')}</p>
            </div>
            <fieldset className="tag-section-filter">
              <legend>
                <span className="tag-section-legend__icon" aria-hidden="true">
                  <Icon name="search" size={13} />
                </span>
                {translate('sectionFilter')}
              </legend>
              <div className="tag-section-filter__row">
                <span className="tag-section-select">
                  <select
                    aria-label={translate('sectionFilterMode')}
                    value={editing.filter?.mode || 'text'}
                    onChange={(event) => setEditing({ ...editing, filter: { mode: event.target.value as FilterMode, value: editing.filter?.value || '' } })}
                  >
                    {FILTER_MODES.map((mode) => (
                      <option key={mode} value={mode}>
                        {translate(FILTER_MODE_LABELS[mode])}
                      </option>
                    ))}
                  </select>
                  <span className="tag-section-select__arrow" aria-hidden="true">
                    <Icon name="chevronDown" size={13} />
                  </span>
                </span>
                <input
                  aria-label={translate('sectionFilterValue')}
                  aria-invalid={filterBroken ? true : undefined}
                  placeholder={translate(FILTER_MODE_PLACEHOLDERS[editing.filter?.mode || 'text'])}
                  maxLength={200}
                  value={editing.filter?.value || ''}
                  onChange={(event) => setEditing({ ...editing, filter: { mode: editing.filter?.mode || 'text', value: event.target.value } })}
                />
              </div>
              {filterBroken && (
                <p className="tag-section-error" role="alert">
                  {translate('sectionFilterInvalid')}
                </p>
              )}
            </fieldset>
            <fieldset className="tag-section-filter tag-section-scope">
              <legend>
                <span className="tag-section-legend__icon" aria-hidden="true">
                  <Icon name="grid" size={13} />
                </span>
                {translate('sectionScope')}
              </legend>
              <span className="tag-section-select tag-section-select--wide">
                <select
                  aria-label={translate('sectionScope')}
                  value={editing.spaceId ? 'space' : 'all'}
                  onChange={(event) => setEditing({ ...editing, spaceId: event.target.value === 'all' ? undefined : activeSpaceId })}
                >
                  <option value="space">{translate('sectionScopeSpace')}</option>
                  <option value="all">{translate('sectionScopeAll')}</option>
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
                {translate('tagsTitle')}
              </legend>
              <MultiSelect
                options={tagOptions}
                selected={editing.tagIds || []}
                onChange={(tagIds) => setEditing({ ...editing, tagIds })}
                searchLabel={translate('searchTags')}
                clearLabel={translate('clearSearch')}
                removeLabel={translate('unselectTag')}
                emptyLabel={translate('tagSectionNoTags')}
                noResultsLabel={translate('tagSectionNoTagMatch')}
              />
            </fieldset>
            <div className="tag-dialog__actions tag-section-actions">
              {editing.id && (
                <Button
                  type="button"
                  variant="secondary"
                  className="tag-section-actions__remove"
                  aria-label={translate('removeTagSection')}
                  title={translate('removeTagSection')}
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
                {translate('cancel')}
              </Button>
              <Button type="submit" variant="confirm" disabled={!editing.name?.trim() || filterBroken}>
                <Icon name="check" size={14} />
                {translate('save')}
              </Button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  )
}
