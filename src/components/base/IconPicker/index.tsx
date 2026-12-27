import { useMemo, useState } from 'react'
import { ICON_KEYWORDS, PICKABLE_ICONS } from '../../../constants/icons'
import { foldText } from '../../../lib/format'
import { type IconName, Icon } from '../Icon'
import './styles.css'

type Props = {
  value?: IconName | null
  onSelect: (icon: IconName) => void
  searchLabel: string
  noResultsLabel: string
  clearLabel?: string
  icons?: IconName[]
  size?: number
}

export function IconPicker({ value, onSelect, searchLabel, noResultsLabel, clearLabel, icons = PICKABLE_ICONS, size = 15 }: Props) {
  const [query, setQuery] = useState('')
  const needle = foldText(query.trim())
  const visible = useMemo(() => (needle ? icons.filter((icon) => foldText(`${icon} ${ICON_KEYWORDS[icon] ?? ''}`).includes(needle)) : icons), [icons, needle])

  return (
    <div className="icon-picker">
      <div className="icon-picker__search">
        <span className="icon-picker__search-icon" aria-hidden="true">
          <Icon name="search" size={13} />
        </span>
        <input
          type="search"
          aria-label={searchLabel}
          placeholder={searchLabel}
          value={query}
          maxLength={40}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              if (visible.length > 0) onSelect(visible[0])
              return
            }
            if (event.key === 'Escape' && query) {
              event.preventDefault()
              event.stopPropagation()
              setQuery('')
            }
          }}
        />
        {query && (
          <button type="button" className="icon-picker__clear" aria-label={clearLabel || searchLabel} title={clearLabel} onClick={() => setQuery('')}>
            <Icon name="close" size={11} />
          </button>
        )}
      </div>
      <div className="icon-picker__grid">
        {visible.length === 0 && <p className="icon-picker__empty">{noResultsLabel}</p>}
        {visible.map((icon) => (
          <button
            type="button"
            key={icon}
            className="icon-picker__icon"
            aria-current={icon === value}
            aria-label={icon}
            title={icon}
            onClick={() => onSelect(icon)}
          >
            <Icon name={icon} size={size} />
          </button>
        ))}
      </div>
    </div>
  )
}
