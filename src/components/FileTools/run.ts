import { joinPath } from '../../lib/format'
import { filesystem } from '../../services/tauri/filesystem'
import type { FileEntry } from '../../types/explorer'
import { toolsApi } from './api'
import { type ArchiveFormat, stripArchiveExtension } from './formats'

const MAX_NAME_ATTEMPTS = 50

export async function freeName(destination: string, base: string, suffix: string): Promise<string> {
  const candidates = [`${base}${suffix}`]
  for (let attempt = 2; attempt <= MAX_NAME_ATTEMPTS; attempt++) candidates.push(`${base} (${attempt})${suffix}`)
  const taken = new Set(candidates.map((name) => joinPath(destination, name)))
  const missing = new Set(await filesystem.missingPaths([...taken]))
  const free = candidates.find((name) => missing.has(joinPath(destination, name)))
  if (!free) throw new Error(`No free name for ${base}${suffix} in ${destination}`)
  return free
}

export function archiveBaseName(entries: FileEntry[]): string {
  return entries.length === 1 ? stripArchiveExtension(entries[0].name) : 'Archive'
}

export async function compressEntries(entries: FileEntry[], destination: string, format: ArchiveFormat): Promise<string> {
  const name = await freeName(destination, archiveBaseName(entries), `.${format}`)
  return toolsApi.compress(
    entries.map((entry) => entry.path),
    destination,
    name
  )
}

export async function extractEntry(entry: FileEntry, destination: string): Promise<string> {
  const name = await freeName(destination, stripArchiveExtension(entry.name), '')
  return toolsApi.extract(entry.path, destination, name)
}
