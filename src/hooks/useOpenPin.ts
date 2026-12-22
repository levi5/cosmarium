import { _try } from 'funcio'
import { useCallback } from 'react'
import { useFileWorkspace } from '../lib/files'
import { filesystem } from '../services/tauri/filesystem'
import type { SpacePin } from '../stores/spaceStore'

export function useOpenPin(): (pin: SpacePin) => Promise<void> {
  const { navigateTo } = useFileWorkspace()

  return useCallback(
    async (pin: SpacePin) => {
      if (pin.kind === 'file') {
        await _try.async(() => filesystem.openWithDefault(pin.path))
        return
      }
      navigateTo(pin.path)
    },
    [navigateTo]
  )
}
