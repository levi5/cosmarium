import { useState } from 'react'
import type { FileEntry } from '../../types/explorer'

export function useInspection() {
  const [preview, setPreview] = useState<FileEntry | null>(null)
  const [openWithTarget, setOpenWithTarget] = useState<FileEntry | null>(null)
  const [propertiesTarget, setPropertiesTarget] = useState<FileEntry | null>(null)
  const [tagTargets, setTagTargets] = useState<FileEntry[]>([])
  const [deleteTagId, setDeleteTagId] = useState<string | null>(null)
  return {
    preview,
    openWithTarget,
    setOpenWithTarget,
    setPreview,
    propertiesTarget,
    setPropertiesTarget,
    tagTargets,
    setTagTargets,
    deleteTagId,
    setDeleteTagId,
    hasDialog: Boolean(preview || openWithTarget || propertiesTarget || tagTargets.length || deleteTagId)
  }
}

export type Inspection = ReturnType<typeof useInspection>
