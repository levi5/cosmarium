import { invoke } from '@tauri-apps/api/core'
import { create } from 'zustand'

export type ClipboardMode = 'copy' | 'cut'

type FileClipboard = {
  mode: ClipboardMode | null
  paths: string[]
}

type ClipboardState = FileClipboard & {
  setClipboard: (mode: ClipboardMode, paths: string[]) => void
  clear: () => void
}

let pendingWrite = Promise.resolve()
let revision = 0
let latestRead = 0

function publish(clipboard: FileClipboard) {
  revision++
  pendingWrite = pendingWrite
    .then(() => invoke<void>('write_file_clipboard', { clipboard }))
    .catch((reason) => console.warn('Could not share file clipboard', reason))
}

export const useClipboardStore = create<ClipboardState>()((set) => ({
  mode: null,
  paths: [],
  setClipboard: (mode, paths) => {
    const clipboard = { mode, paths: [...paths] }
    set(clipboard)
    publish(clipboard)
  },
  clear: () => {
    const clipboard = { mode: null, paths: [] }
    set(clipboard)
    publish(clipboard)
  }
}))

export async function refreshFileClipboard() {
  const currentRevision = revision
  const read = ++latestRead
  await pendingWrite
  try {
    const clipboard = await invoke<FileClipboard>('read_file_clipboard')
    if (currentRevision === revision && read === latestRead) useClipboardStore.setState(clipboard)
  } catch (reason) {
    console.warn('Could not read shared file clipboard', reason)
  }
  return useClipboardStore.getState()
}
