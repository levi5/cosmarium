import { useEffect } from 'react'
import { refreshFileClipboard } from '../stores/clipboardStore'

export function useClipboardSync() {
  useEffect(() => {
    const refresh = () => void refreshFileClipboard()
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    refresh()
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', onVisibility)
    document.addEventListener('contextmenu', refresh, true)
    return () => {
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', onVisibility)
      document.removeEventListener('contextmenu', refresh, true)
    }
  }, [])
}
