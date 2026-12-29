import { _Array } from 'funcio'
import { useEffect, useState } from 'react'
import { Icon } from '../base/Icon'
import { FileIcon } from '../FileIcon'
import '../FileIcon/styles.css'
import { useMissingPaths } from '../../hooks/useMissingPaths'
import { useOpenPin } from '../../hooks/useOpenPin'
import { useFileWorkspace } from '../../lib/files'
import { createTranslator } from '../../lib/i18n'
import { useOrganizer } from '../../lib/organizer'
import { usePreferences } from '../../lib/preferences'
import type { SpacePin } from '../../stores/spaceStore'
import './styles.css'
import { readStorage, STORAGE, writeStorage } from '../../constants/storage'

const locations = [
  ['desktop', 'desktop'],
  ['downloads', 'downloads'],
  ['documents', 'documents'],
  ['pictures', 'pictures'],
  ['music', 'music']
] as const

export function QuickAccess() {
  const { locations: systemLocations } = useFileWorkspace()
  const openPin = useOpenPin()
  const { quickAccess, hiddenQuickAccess, removeQuickAccess } = useOrganizer()
  const { language, iconSize } = usePreferences()
  const [expanded, setExpanded] = useState(() => readStorage(STORAGE.quickAccessExpanded) !== 'false')
  const translateText = createTranslator(language)
  useEffect(() => {
    writeStorage(STORAGE.quickAccessExpanded, String(expanded))
  }, [expanded])
  const missingPins = useMissingPaths(quickAccess.map((pin) => pin.path))
  if (!systemLocations) return null
  const defaultItems: SpacePin[] = locations
    .map(([location, label]) => ({ path: systemLocations[location], name: translateText(label), kind: 'directory' as const }))
    .filter((item) => !hiddenQuickAccess.includes(item.path))
  const items = _Array.uniqBy<SpacePin, string>((pin) => pin.path, [...defaultItems, ...quickAccess])
  const missing = missingPins
  return (
    <section className="quick-access">
      <button type="button" className="quick-access__heading" onClick={() => setExpanded((current) => !current)} aria-expanded={expanded}>
        <Icon name="chevron" size={13} />
        <span>{translateText('quickAccess')}</span>
      </button>
      {expanded && (
        <div className="quick-access__grid">
          {items.map((item) => (
            <div className={`quick-access__item${missing.has(item.path) ? ' is-missing' : ''}`} key={item.path}>
              <button
                type="button"
                className="quick-access__open"
                title={missing.has(item.path) ? translateText('pinMissing').replace('{name}', item.name) : item.path}
                onClick={() => void openPin(item)}
              >
                <span className="quick-access__icon">
                  <FileIcon entry={{ name: item.name, kind: item.kind ?? 'directory' }} size={iconSize} />
                </span>
                <span>{item.name}</span>
              </button>
              <button
                type="button"
                className="quick-access__pin"
                title={translateText('unpinQuickAccess')}
                aria-label={`${translateText('unpinQuickAccess')}: ${item.name}`}
                onClick={() => removeQuickAccess(item.path)}
              >
                <Icon name="pin" size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
