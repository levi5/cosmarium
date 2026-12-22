import { useLocation } from 'react-router-dom'
import { useFileWorkspace } from '../lib/files'
import { lastSegment } from '../lib/format'
import { createTranslator } from '../lib/i18n'
import { usePreferences } from '../lib/preferences'

export function useLocationTitle(): string {
  const { language } = usePreferences()
  const { currentPath, locations } = useFileWorkspace()
  const { pathname } = useLocation()
  const translateText = createTranslator(language)
  const home = translateText('home')
  if (pathname === '/settings') return translateText('settingsTitle')
  if (!currentPath || currentPath === locations?.home) return home
  if (locations?.trash && currentPath === locations.trash) return translateText('trash')
  return lastSegment(currentPath, home)
}
