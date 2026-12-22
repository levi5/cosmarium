import { getCurrentWindow } from '@tauri-apps/api/window'
import { useEffect } from 'react'

async function applyWindowTitle(title: string): Promise<void> {
  try {
    await getCurrentWindow().setTitle(title)
  } catch {}
}

export function useWindowTitle(title: string): void {
  useEffect(() => {
    if (!title) return
    document.title = title
    void applyWindowTitle(title)
  }, [title])
}
