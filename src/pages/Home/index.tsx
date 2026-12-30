import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '../../components/base/Button'
import { Icon } from '../../components/base/Icon'
import { DriveOverview } from '../../components/DriveOverview'
import { FileBrowser } from '../../components/FileBrowser'
import { QuickAccess } from '../../components/QuickAccess'
import { useLocationTitle } from '../../hooks/useLocationTitle'
import { useFileWorkspace } from '../../lib/files'
import { errorMessage } from '../../lib/format'
import { createTranslator } from '../../lib/i18n'
import { nameIssue } from '../../lib/inlineRename'
import { usePreferences } from '../../lib/preferences'
import './styles.css'

export function Home() {
  const { language, showRecent } = usePreferences()
  const { createFolder, currentPath, entries, locations } = useFileWorkspace()
  const translateText = useMemo(() => createTranslator(language), [language])
  const atHome = currentPath === locations?.home
  const title = useLocationTitle()
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const draftRef = useRef<HTMLInputElement>(null)
  const drafting = draft !== null
  const names = useMemo(() => entries.map((entry) => entry.name), [entries])
  const issue = draft === null ? null : nameIssue(draft, '', names)
  const message = error ?? (issue === 'invalid' ? translateText('nameInvalidChars') : issue === 'duplicate' ? translateText('nameAlreadyExists') : null)

  useEffect(() => {
    if (drafting) draftRef.current?.focus()
  }, [drafting])

  const cancel = () => {
    setDraft(null)
    setError(null)
  }
  const commit = async () => {
    const name = draft?.trim()
    if (!name || issue) return
    try {
      await createFolder(name)
      cancel()
    } catch (reason) {
      setError(errorMessage(reason))
      draftRef.current?.focus()
    }
  }

  return (
    <section className="home-page">
      <div className="home-actions">
        <h1 title={title}>{title}</h1>
        {draft === null ? (
          <Button
            variant="ghost"
            className="home-new-folder"
            aria-label={translateText('newFolder')}
            title={translateText('newFolder')}
            onClick={() => setDraft('')}
          >
            <Icon name="plus" size={14} />
          </Button>
        ) : (
          <span className="home-new-folder-field">
            <input
              ref={draftRef}
              className="awaiting-name"
              data-typed={draft ? 'true' : 'false'}
              aria-label={translateText('newFolderPrompt')}
              aria-invalid={message ? true : undefined}
              placeholder={translateText('newFolderPrompt')}
              maxLength={128}
              spellCheck={false}
              autoComplete="off"
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value)
                setError(null)
              }}
              onBlur={() => {
                if (draft.trim() && !message) void commit()
                else cancel()
              }}
              onKeyDown={(event) => {
                event.stopPropagation()
                if (event.key === 'Enter') {
                  event.preventDefault()
                  void commit()
                }
                if (event.key === 'Escape') {
                  event.preventDefault()
                  cancel()
                }
              }}
            />
            {message && (
              <small className="home-new-folder-error" role="alert">
                {message}
              </small>
            )}
          </span>
        )}
      </div>
      {atHome ? (
        <>
          <section className="home-panel">
            <QuickAccess />
            {showRecent && <FileBrowser compact />}
            {showRecent && <DriveOverview />}
          </section>
          {!showRecent && <FileBrowser />}
          {!showRecent && <DriveOverview />}
        </>
      ) : (
        <FileBrowser />
      )}
    </section>
  )
}
