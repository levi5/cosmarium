import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useFileWorkspace } from '../lib/files'
import { useSpaceStore } from '../stores/spaceStore'

export function useSpaceNavigation(): void {
  const { currentPath, locations, navigateTo } = useFileWorkspace()
  const navigate = useNavigate()
  const activeId = useSpaceStore((state) => state.activeId)
  const rememberPath = useSpaceStore((state) => state.rememberPath)
  const previousId = useRef(activeId)

  useEffect(() => {
    if (previousId.current === activeId) return
    previousId.current = activeId
    const target = useSpaceStore.getState().spaces.find((space) => space.id === activeId)?.path || locations?.home
    navigate('/')
    if (target) navigateTo(target)
  }, [activeId, locations, navigate, navigateTo])

  useEffect(() => {
    rememberPath(currentPath)
  }, [currentPath, rememberPath])
}
