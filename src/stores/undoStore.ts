import { create } from 'zustand'
import { errorMessage } from '../lib/format'
import { createTranslator } from '../lib/i18n'
import type { Language } from '../lib/preferences'
import { filesystem } from '../services/tauri/filesystem'
import type { UndoStep } from '../types/explorer'

type UndoToast = { text: string; tone: 'ok' | 'error' }

export type UndoMetadata = {
  relocateEntry: (from: string, to: string) => void
  archiveEntries: (paths: string[]) => void
  restoreLastArchive: () => void
}

type UndoState = {
  toast: UndoToast | null
  metadata: UndoMetadata | null
  setMetadata: (metadata: UndoMetadata | null) => void
  dismiss: () => void
  run: (language: Language) => Promise<void>
}

export function applyMetadataForStep(step: UndoStep, metadata: UndoMetadata): void {
  switch (step.kind) {
    case 'rename':
      metadata.relocateEntry(step.to, step.from)
      return
    case 'move_back':
      step.to.forEach((path, index) => {
        const target = step.from[index]
        if (target) metadata.relocateEntry(path, target)
      })
      return
    case 'remove_copies':
    case 'remove_created':
      metadata.archiveEntries(step.paths)
      return
    case 'restore_trash':
      metadata.restoreLastArchive()
      return
    default:
      return
  }
}

function describeStep(step: UndoStep, language: Language): string {
  const translateText = createTranslator(language)
  switch (step.kind) {
    case 'rename':
      return translateText('undoDone')
    case 'clear':
      return translateText('undoDone')
    default:
      return translateText('restoreDone').replace('{count}', String(step.count))
  }
}

let timer: number | null = null

export const useUndoStore = create<UndoState>((set, get) => ({
  toast: null,
  metadata: null,
  setMetadata: (metadata) => set({ metadata }),
  dismiss: () => set({ toast: null }),
  run: async (language) => {
    const translateText = createTranslator(language)
    try {
      const step = await filesystem.undoLast()
      const metadata = get().metadata
      if (metadata) applyMetadataForStep(step, metadata)
      set({ toast: { text: describeStep(step, language), tone: 'ok' } })
    } catch (reason) {
      const message = errorMessage(reason)
      const text = message === 'Nothing to undo.' ? translateText('undoNone') : `${translateText('error')}: ${message}`
      set({ toast: { text, tone: 'error' } })
    }
    if (timer) window.clearTimeout(timer)
    timer = window.setTimeout(() => set({ toast: null }), 4000)
  }
}))
