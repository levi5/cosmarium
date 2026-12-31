import { createTranslator } from '../../lib/i18n'
import { usePreferences } from '../../lib/preferences'
import { driveLabel, useDriveAliasStore } from '../../stores/driveAliasStore'
import { isDriveHidden, useHiddenDriveStore } from '../../stores/hiddenDriveStore'
import type { Volume } from '../../types/explorer'
import { Button } from '../base/Button'
import { Icon } from '../base/Icon'

type Props = { volume: Volume; className?: string; size?: number }

export function DriveVisibilityButton({ volume, className = '', size = 14 }: Props) {
  const { language } = usePreferences()
  const translateText = createTranslator(language)
  const aliases = useDriveAliasStore((state) => state.aliases)
  const hidden = useHiddenDriveStore((state) => isDriveHidden(state.hidden, volume.mount_point))
  const toggleHidden = useHiddenDriveStore((state) => state.toggleHidden)
  const label = translateText(hidden ? 'showDrive' : 'hideDrive')
  return (
    <Button
      variant="ghost"
      className={className}
      title={label}
      aria-label={`${label}: ${driveLabel(volume, aliases)}`}
      aria-pressed={hidden}
      onClick={() => toggleHidden(volume.mount_point)}
    >
      <Icon name={hidden ? 'eye' : 'eyeOff'} size={size} />
    </Button>
  )
}
