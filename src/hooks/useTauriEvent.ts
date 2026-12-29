import type { Event } from '@tauri-apps/api/event'
import { listen } from '@tauri-apps/api/event'
import { _try } from 'funcio'
import { useEffect, useRef } from 'react'
import { errorMessage } from '../lib/format'
import { reportFailure } from '../stores/noticeStore'

export function useTauriEvent<T>(name: string, onEvent: (payload: T) => void, describeFailure?: (message: string) => string) {
  const latest = useRef(onEvent)
  latest.current = onEvent
  const describe = useRef(describeFailure)
  describe.current = describeFailure

  useEffect(() => {
    let cancelled = false
    let unlisten: (() => void) | undefined
    const subscribe = async () => {
      const subscription = await _try.async(() => listen<T>(name, (event: Event<T>) => latest.current(event.payload)))
      subscription.match({
        right: (off) => {
          if (cancelled) off()
          else unlisten = off
        },
        left: (reason) => {
          if (cancelled) return
          const message = errorMessage(reason)
          reportFailure(describe.current ? describe.current(message) : message)
        }
      })
    }
    void subscribe()
    return () => {
      cancelled = true
      unlisten?.()
    }
  }, [name])
}
