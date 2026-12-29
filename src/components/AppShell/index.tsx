import { getCurrentWindow } from '@tauri-apps/api/window'
import { type ReactNode, useEffect, useState } from 'react'
import { useLocationTitle } from '../../hooks/useLocationTitle'
import { useNativeFileDrop } from '../../hooks/useNativeFileDrop'
import { useSpaceDigits } from '../../hooks/useSpaceDigits'
import { useSpaceNavigation } from '../../hooks/useSpaceNavigation'
import { useWindowTitle } from '../../hooks/useWindowTitle'
import { createTranslator } from '../../lib/i18n'
import { useOrganizer } from '../../lib/organizer'
import { usePreferences } from '../../lib/preferences'
import { useSpaceStore } from '../../stores/spaceStore'
import { Header } from '../Header'
import { NoticeToast } from '../NoticeToast'
import { Sidebar } from '../Sidebar'
import { SpacesOverview } from '../SpacesOverview'
import { StatusBar } from '../StatusBar'
import { TransferProgress } from '../TransferProgress'
import { UndoToast } from '../UndoToast'
import './styles.css'

export function AppShell({ children }: { children: ReactNode }) {
  const { addToSection } = useOrganizer()
  useNativeFileDrop(addToSection)
  useSpaceNavigation()
  useSpaceDigits()
  const { language } = usePreferences()
  const translateText = createTranslator(language)
  const spacesOpen = useSpaceStore((state) => state.overviewOpen)
  const [maximized, setMaximized] = useState(false)
  const windowTitle = useLocationTitle()
  useWindowTitle(windowTitle)

  useEffect(() => {
    let unlisten: (() => void) | undefined
    let alive = true
    const sync = async () => {
      try {
        const win = getCurrentWindow()
        const isMax = (await win.isMaximized()) || (await win.isFullscreen())
        if (alive) setMaximized(isMax)
      } catch {}
    }
    void sync()
    try {
      getCurrentWindow()
        .onResized(() => {
          void sync()
        })
        .then((off) => {
          if (alive) unlisten = off
          else off()
        })
        .catch(() => {})
    } catch {}
    return () => {
      alive = false
      unlisten?.()
    }
  }, [])

  return (
    <div className={`app-shell${maximized ? ' is-maximized' : ''}`}>
      <Header />
      <div className={`app-shell__body${spacesOpen ? ' is-spaces-open' : ''}`}>
        <Sidebar />
        <SpacesOverview />
        <main className="app-content">
          <div className="app-content__scroll">{children}</div>
          <StatusBar />
        </main>
      </div>
      <TransferProgress
        language={language}
        labels={{
          copying: translateText('copying'),
          moving: translateText('moving'),
          trashing: translateText('trashing'),
          cancel: translateText('cancel'),
          close: translateText('close'),
          done: translateText('transferDone'),
          failed: translateText('transferFailed')
        }}
      />
      <UndoToast />
      <NoticeToast />
    </div>
  )
}
