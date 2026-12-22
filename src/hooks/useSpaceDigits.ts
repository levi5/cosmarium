import { useEffect } from 'react'
import { isEditableTarget } from '../lib/shortcuts'
import { useSpaceStore } from '../stores/spaceStore'

export function useSpaceDigits(): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.ctrlKey || event.altKey || event.shiftKey || event.metaKey) return
      if (!/^[1-9]$/.test(event.key) || isEditableTarget(event.target) || document.querySelector('[role="dialog"]')) return
      const space = useSpaceStore.getState().spaces[Number(event.key) - 1]
      if (!space) return
      event.preventDefault()
      useSpaceStore.getState().setActive(space.id)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
