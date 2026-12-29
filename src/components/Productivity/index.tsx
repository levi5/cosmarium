import { useId, useState } from 'react'
import type { Language } from '../../lib/preferences'
import { type SavedWorkspace, useProductivityStore, type VirtualFolder, type WorkspaceSnapshot } from '../../stores/productivityStore'
import { Button } from '../base/Button'
import { Dialog } from '../base/Dialog'
import { Icon } from '../base/Icon'
import { Switch } from '../base/Switch'
import { toolMessages } from '../FileTools/messages'
import { productivityMessages } from './messages'
import './styles.css'

type Props = {
  language: Language
  root: string
  query: string
  snapshot: () => WorkspaceSnapshot
  onWorkspace: (workspace: SavedWorkspace) => void
  onFolder: (folder: VirtualFolder) => void
  onClose: () => void
}

export function Productivity({ language, root, query, snapshot, onWorkspace, onFolder, onClose }: Props) {
  const messages = productivityMessages(language)
  const titleId = useId()
  const store = useProductivityStore()
  const [workspaceName, setWorkspaceName] = useState('')
  const [folderName, setFolderName] = useState('')
  const [folderRoot, setFolderRoot] = useState(root)
  const [folderQuery, setFolderQuery] = useState(query)
  return (
    <Dialog backdropClass="productivity-backdrop" dismissLabel={messages.title} onClose={onClose}>
      <section className="dialog-panel productivity-dialog" aria-labelledby={titleId}>
        <header className="productivity-header">
          <span className="productivity-header__icon">
            <Icon name="grid" size={22} />
          </span>
          <div>
            <h2 id={titleId}>{messages.title}</h2>
            <p>{messages.subtitle}</p>
          </div>
          <button type="button" className="productivity-close" aria-label={toolMessages(language).close} onClick={onClose}>
            <Icon name="close" size={18} />
          </button>
        </header>
        <div className="productivity-content">
          <section className={`productivity-rehearsal${store.rehearsal ? ' is-enabled' : ''}`}>
            <span className="productivity-section__icon">
              <Icon name="check" size={20} />
            </span>
            <div>
              <div className="productivity-rehearsal__toggle">
                <strong id={`${titleId}-rehearsal`}>{messages.rehearsal}</strong>
                <Switch
                  checked={store.rehearsal}
                  onChange={store.setRehearsal}
                  aria-labelledby={`${titleId}-rehearsal`}
                  aria-describedby={`${titleId}-rehearsal-help`}
                />
              </div>
              <p id={`${titleId}-rehearsal-help`}>{messages.rehearsalHelp}</p>
            </div>
          </section>
          <div className="productivity-columns">
            <section className="productivity-section">
              <div className="productivity-section__heading">
                <span className="productivity-section__icon">
                  <Icon name="split" size={20} />
                </span>
                <h3>{messages.workspaces}</h3>
                <span className="productivity-count">{store.workspaces.length}</span>
              </div>
              <p className="productivity-help">{messages.workspaceHelp}</p>
              <form
                onSubmit={(event) => {
                  event.preventDefault()
                  if (!workspaceName.trim()) return
                  store.saveWorkspace(workspaceName, snapshot())
                  setWorkspaceName('')
                }}
              >
                <label>
                  {messages.name}
                  <input
                    value={workspaceName}
                    placeholder={messages.workspacePlaceholder}
                    maxLength={100}
                    onChange={(event) => setWorkspaceName(event.target.value)}
                  />
                </label>
                <Button variant="primary" type="submit" disabled={!workspaceName.trim() || !root}>
                  <Icon name="plus" size={14} />
                  {messages.saveWorkspace}
                </Button>
              </form>
              <div className="productivity-saved-heading">{messages.savedWorkspaces}</div>
              {!store.workspaces.length && (
                <div className="productivity-empty">
                  <Icon name="split" size={24} />
                  <p>{messages.emptyWorkspaces}</p>
                </div>
              )}
              <ul className="productivity-list" aria-label={messages.savedWorkspaces}>
                {store.workspaces.map((item) => (
                  <li key={item.id}>
                    <span>
                      {item.name}
                      <small>
                        {item.snapshot.paths.length} {messages.tabs} · {item.snapshot.paths[item.snapshot.activeIndex]}
                      </small>
                    </span>
                    <Button
                      aria-label={`${messages.open}: ${item.name}`}
                      onClick={() => {
                        onWorkspace(item)
                        onClose()
                      }}
                    >
                      <Icon name="arrow" size={14} />
                      {messages.open}
                    </Button>
                    <Button
                      variant="ghost"
                      className="productivity-remove"
                      title={messages.remove}
                      aria-label={`${messages.remove}: ${item.name}`}
                      onClick={() => store.removeWorkspace(item.id)}
                    >
                      <Icon name="trash" size={14} />
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
            <section className="productivity-section">
              <div className="productivity-section__heading">
                <span className="productivity-section__icon">
                  <Icon name="folder" size={20} />
                </span>
                <h3>{messages.folders}</h3>
                <span className="productivity-count">{store.folders.length}</span>
              </div>
              <p className="productivity-help">{messages.folderHelp}</p>
              <form
                onSubmit={(event) => {
                  event.preventDefault()
                  store.saveFolder(folderName, folderRoot, folderQuery)
                  setFolderName('')
                }}
              >
                <label>
                  {messages.name}
                  <input value={folderName} placeholder={messages.folderPlaceholder} maxLength={100} onChange={(event) => setFolderName(event.target.value)} />
                </label>
                <label>
                  {messages.root}
                  <input value={folderRoot} onChange={(event) => setFolderRoot(event.target.value)} />
                </label>
                <label>
                  {messages.query}
                  <input value={folderQuery} placeholder="ext:pdf size:1mb" onChange={(event) => setFolderQuery(event.target.value)} />
                </label>
                <details className="productivity-rules">
                  <summary>{messages.ruleHelp}</summary>
                  <p>{messages.rules}</p>
                </details>
                <Button variant="primary" type="submit" disabled={!folderName.trim() || !folderRoot.trim() || !folderQuery.trim()}>
                  <Icon name="plus" size={14} />
                  {messages.saveFolder}
                </Button>
              </form>
              <div className="productivity-saved-heading">{messages.savedFolders}</div>
              {!store.folders.length && (
                <div className="productivity-empty">
                  <Icon name="folder" size={24} />
                  <p>{messages.emptyFolders}</p>
                </div>
              )}
              <ul className="productivity-list" aria-label={messages.savedFolders}>
                {store.folders.map((item) => (
                  <li key={item.id}>
                    <span>
                      {item.name}
                      <small>
                        {item.root} · {item.query}
                      </small>
                    </span>
                    <Button
                      aria-label={`${messages.open}: ${item.name}`}
                      onClick={() => {
                        onFolder(item)
                        onClose()
                      }}
                    >
                      <Icon name="arrow" size={14} />
                      {messages.open}
                    </Button>
                    <Button
                      variant="ghost"
                      className="productivity-remove"
                      title={messages.remove}
                      aria-label={`${messages.remove}: ${item.name}`}
                      onClick={() => store.removeFolder(item.id)}
                    >
                      <Icon name="trash" size={14} />
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
        <footer className="productivity-footer">
          <span className="productivity-footer__hint">
            <Icon name="info" size={14} />
            {messages.safeOrganization}
          </span>
          <Button variant="ghost" onClick={onClose}>
            {toolMessages(language).close}
          </Button>
        </footer>
      </section>
    </Dialog>
  )
}
