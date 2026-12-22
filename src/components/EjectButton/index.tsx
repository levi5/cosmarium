import { useState } from 'react'
import { useFileWorkspace } from '../../lib/files'
import { errorMessage, isWithinPath } from '../../lib/format'
import { createTranslator } from '../../lib/i18n'
import { usePreferences } from '../../lib/preferences'
import { filesystem } from '../../services/tauri/filesystem'
import { driveLabel, useDriveAliasStore } from '../../stores/driveAliasStore'
import { useTransferStore } from '../../stores/transferStore'
import type { Volume } from '../../types/explorer'
import { Button } from '../base/Button'
import { Icon } from '../base/Icon'
import { ConfirmDialog } from '../ConfirmDialog'

type Props = { volume: Volume; className?: string; size?: number }

export function EjectButton({ volume, className = '', size = 14 }: Props) {
  const [confirming, setConfirming] = useState(false)
  const [ejecting, setEjecting] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const { language } = usePreferences()
  const translateText = createTranslator(language)
  const aliases = useDriveAliasStore((state) => state.aliases)
  const { currentPath, locations, navigateTo, refreshVolumes } = useFileWorkspace()
  const transfersRunning = useTransferStore((state) => Object.values(state.items).some((item) => !item.finished))
  const name = driveLabel(volume, aliases)

  if (!volume.removable) return null

  const handleEject = async () => {
    setConfirming(false)
    setEjecting(true)
    try {
      await filesystem.ejectVolume(volume.mount_point)
      if (locations?.home && isWithinPath(currentPath, volume.mount_point)) navigateTo(locations.home)
      setNotice(translateText('ejectDone').replace('{name}', name))
    } catch (reason) {
      setNotice(`${translateText('ejectFailed').replace('{name}', name)} ${errorMessage(reason)}`.trim())
    } finally {
      setEjecting(false)
    }
  }

  const dismissNotice = () => {
    setNotice(null)
    void refreshVolumes()
  }

  return (
    <>
      <Button
        variant="ghost"
        className={className}
        title={ejecting ? translateText('ejecting') : translateText('eject')}
        aria-label={`${translateText('eject')}: ${name}`}
        aria-busy={ejecting}
        disabled={ejecting}
        onClick={() => setConfirming(true)}
      >
        <Icon name="eject" size={size} />
      </Button>
      {confirming && (
        <ConfirmDialog
          title={translateText('ejectTitle')}
          message={`${translateText('ejectMessage').replace('{name}', name)}${transfersRunning ? ` ${translateText('ejectBusyWarning')}` : ''}`}
          confirmLabel={translateText('eject')}
          cancelLabel={translateText('cancel')}
          onConfirm={() => void handleEject()}
          onClose={() => setConfirming(false)}
        />
      )}
      {notice && (
        <ConfirmDialog
          title={translateText('ejectTitle')}
          message={notice}
          confirmLabel={translateText('ok')}
          cancelLabel={translateText('cancel')}
          hideCancel
          onConfirm={dismissNotice}
          onClose={dismissNotice}
        />
      )}
    </>
  )
}
