import { useEffect, useId, useState } from 'react'
import { errorMessage } from '../../lib/format'
import { createTranslator } from '../../lib/i18n'
import type { Language } from '../../lib/preferences'
import { type FileApplication, filesystem } from '../../services/tauri/filesystem'
import { fileTypeKey, useOpenWithStore } from '../../stores/openWithStore'
import type { FileEntry } from '../../types/explorer'
import { Button } from '../base/Button'
import { Dialog } from '../base/Dialog'
import { Icon } from '../base/Icon'
import { Switch } from '../base/Switch'
import './styles.css'

export function OpenWithDialog({ entry, language, onClose }: { entry: FileEntry; language: Language; onClose: () => void }) {
  const translate = createTranslator(language)
  const alwaysLabelId = useId()
  const [apps, setApps] = useState<FileApplication[]>([])
  const [loading, setLoading] = useState(true)
  const [opening, setOpening] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const typeKey = fileTypeKey(entry.path)
  const pinnedApp = useOpenWithStore((state) => state.defaults[typeKey] ?? null)
  const setDefaultApp = useOpenWithStore((state) => state.setDefaultApp)
  const clearDefaultApp = useOpenWithStore((state) => state.clearDefaultApp)
  const [always, setAlways] = useState(Boolean(pinnedApp))
  const visibleApps = apps.filter((app) => app.name.toLocaleLowerCase(language).includes(query.trim().toLocaleLowerCase(language)))
  useEffect(() => {
    let alive = true
    setLoading(true)
    setError(null)
    filesystem.listApplications(entry.path).then(
      (items) => {
        if (alive) {
          setApps(items)
          setLoading(false)
        }
      },
      (reason) => {
        if (alive) {
          setError(errorMessage(reason))
          setLoading(false)
        }
      }
    )
    return () => {
      alive = false
    }
  }, [entry.path])
  const open = async (app: FileApplication) => {
    if (opening) return
    setOpening(true)
    setError(null)
    try {
      await filesystem.openWithApplication(entry.path, app.id)
      if (always) setDefaultApp(typeKey, app.id)
      else if (pinnedApp) clearDefaultApp(typeKey)
      onClose()
    } catch (reason) {
      setError(errorMessage(reason))
    } finally {
      setOpening(false)
    }
  }
  return (
    <Dialog backdropClass="open-with-backdrop" dismissLabel={translate('cancel')} onClose={onClose}>
      <section className="notification-surface open-with-dialog" aria-label={translate('openWith')}>
        <header className="open-with-dialog__header">
          <span className="open-with-dialog__heading-icon">
            <Icon name="grid" size={20} />
          </span>
          <div>
            <h2>{translate('openWith')}</h2>
            <p>{translate('chooseApplication')}</p>
          </div>
          <button type="button" className="open-with-dialog__close" aria-label={translate('close')} onClick={onClose}>
            <Icon name="close" size={18} />
          </button>
        </header>
        <div className="open-with-dialog__file">
          <span className="open-with-dialog__file-icon">
            <Icon name="file" size={24} />
          </span>
          <div>
            <strong className="open-with-dialog__filename">{entry.name}</strong>
            <span className="open-with-dialog__path" title={entry.path}>
              {entry.path}
            </span>
          </div>
        </div>
        {!loading && apps.length > 0 && (
          <label className="open-with-dialog__search">
            <Icon name="search" size={16} />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={translate('searchApplications')}
              aria-label={translate('searchApplications')}
              disabled={opening}
            />
          </label>
        )}
        <div className="open-with-dialog__list-heading">
          <span>{translate('compatibleApplications')}</span>
          {!loading && <span>{visibleApps.length}</span>}
        </div>
        {loading && (
          <div className="open-with-dialog__state" role="status">
            <Icon name="clock" size={22} />
            <p>{translate('loading')}</p>
          </div>
        )}
        {error && (
          <div className="open-with-dialog__error" role="alert">
            <Icon name="info" size={16} />
            <span>{error}</span>
          </div>
        )}
        {!loading && !error && !apps.length && (
          <div className="open-with-dialog__state">
            <Icon name="grid" size={24} />
            <p>{translate('noApplications')}</p>
          </div>
        )}
        {!loading && apps.length > 0 && !visibleApps.length && (
          <div className="open-with-dialog__state" role="status">
            <Icon name="search" size={24} />
            <p>{translate('noMatchingApplications')}</p>
          </div>
        )}
        <div className="open-with-dialog__apps" aria-busy={loading || opening}>
          {!loading &&
            visibleApps.map((app) => (
              <button
                type="button"
                key={app.id}
                className={[app.isDefault ? 'is-default' : '', app.id === pinnedApp ? 'is-pinned' : ''].filter(Boolean).join(' ') || undefined}
                aria-label={[app.name, app.isDefault ? translate('defaultApplication') : '', app.id === pinnedApp ? translate('pinnedApplication') : '']
                  .filter(Boolean)
                  .join(' ')}
                disabled={opening}
                onClick={() => void open(app)}
              >
                <span className="open-with-dialog__app-icon">
                  <Icon name={app.id === pinnedApp ? 'pin' : app.isDefault ? 'star' : 'grid'} size={20} />
                </span>
                <span className="open-with-dialog__app-name">{app.name}</span>
                {app.id === pinnedApp && <small className="open-with-dialog__badge open-with-dialog__badge--pinned">{translate('pinnedApplication')}</small>}
                {app.isDefault && <small className="open-with-dialog__badge">{translate('defaultApplication')}</small>}
                <span className="open-with-dialog__app-arrow">
                  <Icon name="arrow" size={16} />
                </span>
              </button>
            ))}
        </div>
        <div className={`open-with-dialog__always${always ? ' is-on' : ''}`}>
          <span className="open-with-dialog__always-icon">
            <Icon name="pin" size={16} />
          </span>
          <span className="open-with-dialog__always-text">
            <strong id={alwaysLabelId}>{translate('alwaysOpenWith')}</strong>
            {typeKey && <small className="open-with-dialog__always-type">{typeKey}</small>}
          </span>
          <Switch checked={always} disabled={opening} aria-labelledby={alwaysLabelId} onChange={setAlways} />
        </div>
        {pinnedApp && (
          <button
            type="button"
            className="open-with-dialog__unpin"
            disabled={opening}
            onClick={() => {
              clearDefaultApp(typeKey)
              setAlways(false)
            }}
          >
            <Icon name="close" size={12} />
            {translate('clearPinnedApplication')}
          </button>
        )}
        <footer className="open-with-dialog__actions">
          <span className="open-with-dialog__hint" role={opening ? 'status' : undefined}>
            <Icon name={opening ? 'clock' : 'info'} size={14} />
            {translate(opening ? 'openingApplication' : always ? 'alwaysOpenHint' : 'openWithHint')}
          </span>
          <Button variant="ghost" onClick={onClose}>
            {translate('cancel')}
          </Button>
        </footer>
      </section>
    </Dialog>
  )
}
