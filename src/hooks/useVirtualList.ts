import { useCallback, useEffect, useRef, useState } from 'react'

export type VirtualWindow = {
  start: number
  count: number
  total: number
  paddingTop: number
  paddingBottom: number
}

type Options = {
  count: number
  itemHeight: number | null
  overscan?: number
  enabled?: boolean
  grid?: boolean
}

const identity = (count: number): VirtualWindow => ({
  start: 0,
  count,
  total: count,
  paddingTop: 0,
  paddingBottom: 0
})

export function useVirtualList({ count, itemHeight, overscan = 6, enabled = true, grid = false }: Options): {
  window: VirtualWindow
  scrollRef: React.RefObject<HTMLDivElement | null>
  onScroll: () => void
  columns: number
} {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [scrollTop, setScrollTop] = useState(0)
  const [viewport, setViewport] = useState(0)
  const [columns, setColumns] = useState(1)

  const measure = useCallback(() => {
    const element = scrollRef.current
    if (!element) return
    setScrollTop(element.scrollTop)
    setViewport(element.clientHeight)
    const tracks = grid ? window.getComputedStyle(element).gridTemplateColumns : ''
    setColumns(tracks && tracks !== 'none' ? Math.max(1, tracks.split(' ').filter(Boolean).length) : 1)
  }, [grid])

  useEffect(() => {
    const element = scrollRef.current
    if (!element) return
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [measure])

  const onScroll = useCallback(() => {
    const element = scrollRef.current
    if (element) setScrollTop(element.scrollTop)
  }, [])

  const range = ((): VirtualWindow => {
    if (!enabled || itemHeight === null || itemHeight <= 0) return identity(count)
    const visible = Math.max(1, Math.ceil((viewport || itemHeight * 12) / itemHeight))
    const rowCount = Math.ceil(count / columns)
    const first = Math.min(Math.max(0, Math.floor(scrollTop / itemHeight)), Math.max(0, rowCount - visible))
    const start = Math.max(0, first - overscan)
    const end = Math.min(rowCount, first + visible + overscan)
    return {
      start: start * columns,
      count: Math.max(0, Math.min(count, end * columns) - start * columns),
      total: count,
      paddingTop: start * itemHeight,
      paddingBottom: Math.max(0, (rowCount - end) * itemHeight)
    }
  })()

  return { window: range, scrollRef, onScroll, columns }
}
