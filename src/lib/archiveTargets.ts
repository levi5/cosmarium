import { filesystem } from '../services/tauri/filesystem'
import type { FileEntry } from '../types/explorer'

export type FolderArchiveTarget = { entry: FileEntry; destination: string }

export async function folderArchiveTarget(path: string): Promise<FolderArchiveTarget> {
  const [entry] = await filesystem.entriesForPaths([path])
  if (!entry) throw new Error(`Folder not found: ${path}`)
  const destination = await filesystem.getParent(path)
  return { entry, destination }
}
