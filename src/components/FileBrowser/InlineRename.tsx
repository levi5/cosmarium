import { useEffect, useId, useRef, useState } from 'react'
import { baseNameEnd, nameIssue } from '../../lib/inlineRename'

export type InlineRenameLabels = { field: string; invalid: string; duplicate: string }

export type InlineRenameState = {
  path: string
  value: string
  busy: boolean
  error: string | null
  labels: InlineRenameLabels
  onChange: (value: string) => void
  onSubmit: (name: string) => void
  onCancel: () => void
}

type Props = {
  state: InlineRenameState
  originalName: string
  kind: 'directory' | 'file'
  siblings: string[]
  wrap?: boolean
}

const MAX_WRAPPED_HEIGHT = 86

export function InlineRename({ state, originalName, kind, siblings, wrap = false }: Props) {
  const { value, busy, error, labels, onChange, onSubmit, onCancel } = state
  const fieldRef = useRef<HTMLTextAreaElement>(null)
  const [typed, setTyped] = useState(false)
  const errorId = useId()
  const issue = nameIssue(value, originalName, siblings)
  const message = error ?? (issue === 'invalid' ? labels.invalid : issue === 'duplicate' ? labels.duplicate : null)

  // biome-ignore lint/correctness/useExhaustiveDependencies: the edited entry is fixed for the lifetime of this editor
  useEffect(() => {
    const field = fieldRef.current
    if (!field) return
    field.focus()
    field.setSelectionRange(0, baseNameEnd(field.value, kind))
  }, [])

  // biome-ignore lint/correctness/useExhaustiveDependencies: the height is remeasured whenever the typed name changes
  useEffect(() => {
    const field = fieldRef.current
    if (!field || !wrap) return
    field.style.height = 'auto'
    field.style.height = `${Math.min(field.scrollHeight, MAX_WRAPPED_HEIGHT)}px`
  }, [value, wrap])

  const commit = () => {
    if (busy) return
    const name = value.trim()
    if (name === originalName) {
      onCancel()
      return
    }
    if (issue) return
    onSubmit(name)
  }

  return (
    <span className={`file-rename ${wrap ? 'file-rename--wrap' : ''}`}>
      <textarea
        ref={fieldRef}
        className="file-rename__input awaiting-name"
        data-typed={typed ? 'true' : 'false'}
        aria-label={labels.field}
        aria-invalid={message ? true : undefined}
        aria-describedby={message ? errorId : undefined}
        title={value}
        value={value}
        rows={1}
        wrap={wrap ? 'soft' : 'off'}
        disabled={busy}
        maxLength={128}
        spellCheck={false}
        autoComplete="off"
        onChange={(event) => {
          setTyped(true)
          onChange(event.target.value.replace(/[\r\n]+/g, ' '))
        }}
        onClick={(event) => event.stopPropagation()}
        onDoubleClick={(event) => event.stopPropagation()}
        onMouseDown={(event) => event.stopPropagation()}
        onDragStart={(event) => event.preventDefault()}
        onBlur={() => {
          if (busy) return
          if (issue || message) onCancel()
          else commit()
        }}
        onKeyDown={(event) => {
          event.stopPropagation()
          if (event.key === 'Enter') {
            event.preventDefault()
            commit()
          }
          if (event.key === 'Escape') {
            event.preventDefault()
            onCancel()
          }
        }}
      />
      {message && (
        <span className="file-rename__error" id={errorId} role="alert">
          {message}
        </span>
      )}
    </span>
  )
}
