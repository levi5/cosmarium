export const DRAG_DWELL_DELAY_MS = 650

type DwellListener = (target: HTMLElement) => void

const listeners = new Set<DwellListener>()
let hoveredTarget: HTMLElement | null = null
let dwellTimer: number | null = null

function stopDwellTimer(): void {
  if (dwellTimer !== null) window.clearTimeout(dwellTimer)
  dwellTimer = null
}

export function trackDragHover(target: HTMLElement | null): void {
  if (target === hoveredTarget) return
  stopDwellTimer()
  hoveredTarget = target
  if (!target) return
  dwellTimer = window.setTimeout(() => {
    stopDwellTimer()
    for (const listener of listeners) listener(target)
  }, DRAG_DWELL_DELAY_MS)
}

export function endDragHover(): void {
  trackDragHover(null)
}

export function onDragDwell(listener: DwellListener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
