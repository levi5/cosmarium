import { create } from 'zustand'

export const NOTICE_TIMEOUT = 5000

export type NoticeTone = 'info' | 'error'
export type Notice = { text: string; tone: NoticeTone }

type NoticeState = {
  notice: Notice | null
  report: (text: string, tone?: NoticeTone) => void
  dismiss: () => void
}

let timer: number | null = null

export const useNoticeStore = create<NoticeState>((set) => ({
  notice: null,
  report: (text, tone = 'error') => {
    if (!text.trim()) return
    set({ notice: { text, tone } })
    if (timer) window.clearTimeout(timer)
    timer = window.setTimeout(() => set({ notice: null }), NOTICE_TIMEOUT)
  },
  dismiss: () => {
    if (timer) window.clearTimeout(timer)
    set({ notice: null })
  }
}))

export function reportFailure(text: string): void {
  useNoticeStore.getState().report(text, 'error')
}
