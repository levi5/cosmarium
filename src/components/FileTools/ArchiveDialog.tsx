import { useState } from 'react'
import type { FileEntry } from '../../types/explorer'
import { Button } from '../base/Button'
import { toolsApi } from './api'
import { ARCHIVE_FORMATS, type ArchiveFormat, stripArchiveExtension } from './formats'
import type { ToolMessages } from './messages'
import { ToolDialog } from './ToolDialog'
import { useTask } from './useTask'

type Props = {
  mode: 'compress' | 'extract'
  entries: FileEntry[]
  destination: string
  labels: ToolMessages
  initialFormat?: ArchiveFormat
  onClose: () => void
  onComplete: () => void
}

function suggestedName(mode: Props['mode'], entries: FileEntry[]): string {
  if (mode === 'extract') return stripArchiveExtension(entries[0].name)
  return entries.length === 1 ? stripArchiveExtension(entries[0].name) : 'Archive'
}

export function ArchiveDialog({ mode, entries, destination, labels, initialFormat, onClose, onComplete }: Props) {
  const [format, setFormat] = useState<ArchiveFormat>(initialFormat ?? 'zip')
  const [baseName, setBaseName] = useState(suggestedName(mode, entries))
  const name = mode === 'compress' ? `${baseName}.${format}` : baseName
  const { busy, error, run } = useTask()
  const operations = {
    compress: () =>
      toolsApi.compress(
        entries.map((entry) => entry.path),
        destination,
        name
      ),
    extract: () => toolsApi.extract(entries[0].path, destination, name)
  }
  return (
    <ToolDialog title={labels[mode]} labels={labels} busy={busy} error={error} onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void run(async () => {
            await operations[mode]()
            onComplete()
            onClose()
          })
        }}
      >
        <label>
          {labels.name}
          <input required value={baseName} onChange={(event) => setBaseName(event.target.value)} disabled={busy} />
        </label>
        {mode === 'compress' && (
          <label>
            {labels.format}
            <select value={format} onChange={(event) => setFormat(event.target.value as ArchiveFormat)} disabled={busy}>
              {ARCHIVE_FORMATS.map((option) => (
                <option key={option} value={option}>
                  .{option}
                </option>
              ))}
            </select>
          </label>
        )}
        <Button type="submit" variant="primary" disabled={busy || !baseName.trim()}>
          {labels.apply}
        </Button>
      </form>
    </ToolDialog>
  )
}
