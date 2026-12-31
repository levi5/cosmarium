import { _Number } from 'funcio'
import { useId, useState } from 'react'
import { useFileWorkspace } from '../../lib/files'
import { createTranslator } from '../../lib/i18n'
import { usePreferences } from '../../lib/preferences'
import { driveLabel, useDriveAliasStore } from '../../stores/driveAliasStore'
import { hiddenVolumeCount, useHiddenDriveStore, visibleVolumes } from '../../stores/hiddenDriveStore'
import { Icon } from '../base/Icon'
import { DriveAliasButton } from '../DriveAliasButton'
import { DriveVisibilityButton } from '../DriveVisibilityButton'
import { EjectButton } from '../EjectButton'
import './styles.css'

function size(value: number, language: string) {
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const index = value ? Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1) : 0
  return `${new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(value / 1024 ** index)} ${units[index]}`
}

export function DriveOverview() {
  const { volumes, navigateTo } = useFileWorkspace()
  const { language } = usePreferences()
  const aliases = useDriveAliasStore((state) => state.aliases)
  const translateText = createTranslator(language)
  const [collapsed, setCollapsed] = useState(false)
  const hiddenDrives = useHiddenDriveStore((state) => state.hidden)
  const revealed = useHiddenDriveStore((state) => state.revealed)
  const setRevealed = useHiddenDriveStore((state) => state.setRevealed)
  const gridId = useId()
  if (!volumes.length) return null
  const listed = visibleVolumes(volumes, hiddenDrives, revealed)
  const hiddenTotal = hiddenVolumeCount(volumes, hiddenDrives)
  return (
    <section className="drive-overview">
      <div className="drive-overview__header">
        <button
          type="button"
          className="drive-overview__heading"
          aria-expanded={!collapsed}
          aria-controls={gridId}
          onClick={() => setCollapsed((current) => !current)}
        >
          <Icon name="chevron" size={13} />
          {translateText('drives')}
        </button>
        {hiddenTotal > 0 && (
          <button
            type="button"
            className="drive-overview__reveal"
            aria-pressed={revealed}
            aria-label={translateText(revealed ? 'hideHiddenDrives' : 'showHiddenDrives').replace('{count}', String(hiddenTotal))}
            title={translateText(revealed ? 'hideHiddenDrives' : 'showHiddenDrives').replace('{count}', String(hiddenTotal))}
            onClick={() => setRevealed(!revealed)}
          >
            <Icon name={revealed ? 'eyeOff' : 'eye'} size={13} />
            {hiddenTotal}
          </button>
        )}
      </div>
      <div id={gridId} className="drive-overview__grid" hidden={collapsed}>
        {listed.map((volume) => {
          const used = volume.total_space > 0 ? _Number.clamp(0, 100, Math.round((1 - volume.available_space / volume.total_space) * 100)) : 0
          return (
            <div className={`drive-overview__card${hiddenDrives.includes(volume.mount_point) ? ' drive-overview__card--hidden' : ''}`} key={volume.mount_point}>
              <button type="button" className="drive-overview__open" title={volume.mount_point} onClick={() => navigateTo(volume.mount_point)}>
                <Icon name="drive" size={20} />
                <span className="drive-overview__body">
                  <strong>{driveLabel(volume, aliases)}</strong>
                  <span className="drive-overview__bar">
                    <i style={{ width: `${used}%` }} />
                  </span>
                  <small>
                    {size(volume.available_space, language)} {translateText('freeOf')} {size(volume.total_space, language)}
                  </small>
                </span>
              </button>
              <DriveAliasButton volume={volume} className="drive-overview__alias" />
              <DriveVisibilityButton volume={volume} className="drive-overview__visibility" size={16} />
              <EjectButton volume={volume} className="drive-overview__eject" size={16} />
            </div>
          )
        })}
      </div>
    </section>
  )
}
