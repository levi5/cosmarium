import { _try } from 'funcio'
import { useCallback } from 'react'
import { useFileWorkspace } from '../lib/files'
import { errorMessage } from '../lib/format'
import { createTranslator } from '../lib/i18n'
import { openPath } from '../lib/openEntry'
import { usePreferences } from '../lib/preferences'
import { filesystem } from '../services/tauri/filesystem'
import { useNoticeStore } from '../stores/noticeStore'
import type { SpacePin } from '../stores/spaceStore'

export function useOpenPin(): (pin: SpacePin) => Promise<void> {
  const { navigateTo } = useFileWorkspace()
  const { language } = usePreferences()
  const report = useNoticeStore((state) => state.report)

  return useCallback(
    async (pin: SpacePin) => {
      const translateText = createTranslator(language)
      const missing = await _try.async(() => filesystem.missingPaths([pin.path]))
      if (missing.getOrElse<string[]>([]).includes(pin.path)) {
        report(translateText('pinMissing').replace('{name}', pin.name || pin.path))
        return
      }
      if (pin.kind === 'file') {
        const opened = await _try.async(() => openPath(pin.path))
        opened.match({
          right: () => {},
          left: (reason) => report(`${translateText('openSystem')}: ${errorMessage(reason)}`)
        })
        return
      }
      navigateTo(pin.path)
    },
    [navigateTo, language, report]
  )
}
