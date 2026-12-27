import { type KeyboardEvent, useId, useMemo, useRef, useState } from 'react'
import { foldText } from '../../../lib/format'
import { type IconName, Icon } from '../Icon'
import './styles.css'

export type MultiSelectOption = { id: string; label: string; icon?: IconName; emoji?: string; color?: string; keywords?: string }

type Props = {
  options: MultiSelectOption[]
  selected: string[]
  onChange: (ids: string[]) => void
  searchLabel: string
  searchPlaceholder?: string
  clearLabel?: string
  removeLabel?: string
  emptyLabel?: string
  noResultsLabel?: string
  /** Below this many options the search field is pointless, so it stays hidden. */
  searchThreshold?: number
}

function Glyph({ option }: { option: MultiSelectOption }) {
  if (!option.icon && !option.emoji) return null
  return (
    <span className="multiselect__glyph" style={option.color ? { color: option.color } : undefined}>
      {option.icon ? <Icon name={option.icon} size={13} /> : option.emoji}
    </span>
  )
}

export function MultiSelect({
  options,
  selected,
  onChange,
  searchLabel,
  searchPlaceholder,
  clearLabel,
  removeLabel,
  emptyLabel,
  noResultsLabel,
  searchThreshold = 8
}: Props) {
  const [query, setQuery] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const listId = useId()
  const needle = foldText(query.trim())
  const chosen = useMemo(() => options.filter((option) => selected.includes(option.id)), [options, selected])
  const visible = useMemo(
    () => (needle ? options.filter((option) => foldText(`${option.label} ${option.keywords ?? ''}`).includes(needle)) : options),
    [options, needle]
  )
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id])

  const moveFocus = (event: KeyboardEvent<HTMLInputElement>) => {
    const inputs = Array.from(listRef.current?.querySelectorAll<HTMLInputElement>('input[type="checkbox"]') ?? [])
    if (inputs.length === 0) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      inputs[0].focus()
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      inputs[inputs.length - 1].focus()
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      if (visible.length > 0) toggle(visible[0].id)
      return
    }
    if (event.key === 'Escape' && query) {
      event.preventDefault()
      event.stopPropagation()
      setQuery('')
    }
  }

  return (
    <div className="multiselect">
      {chosen.length > 0 && (
        <div className="multiselect__chips">
          {chosen.map((option) => (
            <button
              type="button"
              key={option.id}
              className="multiselect__chip"
              style={option.color ? ({ '--chip-color': option.color } as React.CSSProperties) : undefined}
              aria-label={removeLabel ? `${removeLabel}: ${option.label}` : option.label}
              title={removeLabel ? `${removeLabel}: ${option.label}` : option.label}
              onClick={() => toggle(option.id)}
            >
              <Glyph option={option} />
              <span className="multiselect__chip-label">{option.label}</span>
              <Icon name="close" size={10} />
            </button>
          ))}
        </div>
      )}
      {options.length > searchThreshold && (
        <div className="multiselect__search">
          <span className="multiselect__search-icon" aria-hidden="true">
            <Icon name="search" size={13} />
          </span>
          <input
            type="search"
            aria-label={searchLabel}
            aria-controls={listId}
            placeholder={searchPlaceholder || searchLabel}
            value={query}
            maxLength={80}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={moveFocus}
          />
          {query && (
            <button type="button" className="multiselect__clear" aria-label={clearLabel || searchLabel} title={clearLabel} onClick={() => setQuery('')}>
              <Icon name="close" size={11} />
            </button>
          )}
        </div>
      )}
      <div className="multiselect__list" id={listId} ref={listRef}>
        {options.length === 0 && emptyLabel && <p className="multiselect__empty">{emptyLabel}</p>}
        {options.length > 0 && visible.length === 0 && <p className="multiselect__empty">{noResultsLabel}</p>}
        {visible.map((option) => (
          <label key={option.id} className="multiselect__option">
            <input type="checkbox" checked={selected.includes(option.id)} onChange={() => toggle(option.id)} />
            <span className="multiselect__check" aria-hidden="true">
              <Icon name="check" size={12} />
            </span>
            <Glyph option={option} />
            <span className="multiselect__label">{option.label}</span>
          </label>
        ))}
      </div>
    </div>
  )
}
