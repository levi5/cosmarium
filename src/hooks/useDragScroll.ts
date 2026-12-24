import { type MutableRefObject, type PointerEvent as ReactPointerEvent, useCallback, useLayoutEffect, useRef, useState } from 'react'

const PAN_THRESHOLD = 6
const INTERACTIVE = 'button, a, input, textarea, select, [draggable="true"], [role="button"]'

export type DragScroll<T extends HTMLElement> = {
  ref: MutableRefObject<T | null>
  pannable: boolean
  panning: boolean
  handlers: {
    onPointerDown: (event: ReactPointerEvent<T>) => void
    onPointerMove: (event: ReactPointerEvent<T>) => void
    onPointerUp: (event: ReactPointerEvent<T>) => void
    onPointerCancel: (event: ReactPointerEvent<T>) => void
  }
}

export function useDragScroll<T extends HTMLElement>(): DragScroll<T> {
  const ref = useRef<T | null>(null)
  const origin = useRef<{ pointer: number; x: number; left: number } | null>(null)
  const [pannable, setPannable] = useState(false)
  const [panning, setPanning] = useState(false)

  const measure = useCallback(() => {
    const node = ref.current
    setPannable(!!node && node.scrollWidth > node.clientWidth)
  }, [])

  useLayoutEffect(() => {
    measure()
    const node = ref.current
    if (!node || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  })

  const stop = (event: ReactPointerEvent<T>) => {
    if (origin.current?.pointer !== event.pointerId) return
    origin.current = null
    setPanning(false)
    if (ref.current?.hasPointerCapture?.(event.pointerId)) ref.current.releasePointerCapture(event.pointerId)
  }

  return {
    ref,
    pannable,
    panning,
    handlers: {
      onPointerDown: (event) => {
        const node = ref.current
        if (!node || event.button !== 0 || node.scrollWidth <= node.clientWidth) return
        if ((event.target as HTMLElement).closest(INTERACTIVE)) return
        origin.current = { pointer: event.pointerId, x: event.clientX, left: node.scrollLeft }
      },
      onPointerMove: (event) => {
        const node = ref.current
        const start = origin.current
        if (!node || start?.pointer !== event.pointerId) return
        const delta = event.clientX - start.x
        if (!panning) {
          if (Math.abs(delta) < PAN_THRESHOLD) return
          setPanning(true)
          node.setPointerCapture?.(event.pointerId)
        }
        node.scrollLeft = start.left - delta
      },
      onPointerUp: stop,
      onPointerCancel: stop
    }
  }
}
