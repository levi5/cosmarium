import { getCurrentWindow } from '@tauri-apps/api/window'
import { _try } from 'funcio'
import { useEffect } from 'react'

export function useWindowTitle(title: string): void {
  useEffect(() => {
    if (!title) return
    document.title = title
    void _try.async(() => getCurrentWindow().setTitle(title))
  }, [title])
}
