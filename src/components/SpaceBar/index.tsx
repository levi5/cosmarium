import { createTranslator } from '../../lib/i18n'
import { usePreferences } from '../../lib/preferences'
import { spaceLabel, spaceStyle } from '../../lib/spaces'
import { useSpaceStore } from '../../stores/spaceStore'
import { Icon } from '../base/Icon'
import './styles.css'

export function SpaceBar() {
  const { language } = usePreferences()
  const spaces = useSpaceStore((state) => state.spaces)
  const activeId = useSpaceStore((state) => state.activeId)
  const setActive = useSpaceStore((state) => state.setActive)
  const addSpace = useSpaceStore((state) => state.addSpace)
  const setOverviewOpen = useSpaceStore((state) => state.setOverviewOpen)
  const translateText = createTranslator(language)

  return (
    <div className="space-bar">
      <button
        type="button"
        className="space-bar__button"
        aria-label={translateText('manageSpaces')}
        title={translateText('manageSpaces')}
        onClick={() => setOverviewOpen(true)}
      >
        <Icon name="grid" size={15} />
      </button>
      <div className="space-bar__list">
        {spaces.map((space, index) => {
          const label = spaceLabel(space, index, translateText('space'))
          return (
            <button
              type="button"
              key={space.id}
              className={`space-bar__button${space.color ? ' space-bar__button--tinted' : ''}`}
              style={spaceStyle(space)}
              aria-current={space.id === activeId}
              aria-label={label}
              title={label}
              onClick={() => setActive(space.id)}
            >
              <Icon name={space.icon} size={15} />
            </button>
          )
        })}
      </div>
      <button type="button" className="space-bar__button" aria-label={translateText('newSpace')} title={translateText('newSpace')} onClick={addSpace}>
        <Icon name="plus" size={15} />
      </button>
    </div>
  )
}
