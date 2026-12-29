import { useState } from 'react'
import { useContextMenu } from '../../hooks/useContextMenu'
import { useMenuPosition } from '../../hooks/useMenuPosition'
import type { FileEntry } from '../../lib/files'
import { Icon } from '../base/Icon'
import { ARCHIVE_FORMATS, type ArchiveFormat } from '../FileTools/formats'
import './styles.css'
import { Portal } from '../base/Portal'

type Labels = {
  open: string
  openWith: string
  openInNewTab: string
  openTerminal: string
  openTerminalRoot: string
  preview: string
  cut: string
  copy: string
  paste: string
  rename: string
  delete_: string
  moveToTrash: string
  copyPath: string
  quickAccess: string
  tag: string
  compressTo: string
  compress: string
  extractHere: string
  moreActions: string
  backToMenu: string
  properties: string
  showDetailsPane?: string
}

type Submenu = 'compress' | 'more'

type Props = {
  entry: FileEntry
  anchorX: number
  anchorY: number
  canPreview: boolean
  canPaste: boolean
  canExtract: boolean
  labels: Labels
  onOpen: () => void
  onOpenWith: () => void
  onOpenInNewTab: () => void
  onOpenTerminal: () => void
  onOpenTerminalRoot: () => void
  onPreview: () => void
  onCut: () => void
  onCopy: () => void
  onPaste: () => void
  onRename: () => void
  onDelete: () => void
  onTrash: () => void
  onCopyPath: () => void
  onQuickAccess: () => void
  onTag: () => void
  onCompress: (format: ArchiveFormat) => void
  onExtract: () => void
  onProperties: () => void
  detailsPane?: boolean
  onToggleDetailsPane?: () => void
  onClose: () => void
}

export function FileContextMenu({
  entry,
  anchorX,
  anchorY,
  canPreview,
  canPaste,
  canExtract,
  labels,
  onOpen,
  onOpenWith,
  onOpenInNewTab,
  onOpenTerminal,
  onOpenTerminalRoot,
  onPreview,
  onCut,
  onCopy,
  onPaste,
  onRename,
  onDelete,
  onTrash,
  onCopyPath,
  onQuickAccess,
  onTag,
  onCompress,
  onExtract,
  onProperties,
  detailsPane = false,
  onToggleDetailsPane,
  onClose
}: Props) {
  const { ref, position } = useMenuPosition(anchorX, anchorY)
  const [submenu, setSubmenu] = useState<Submenu | null>(null)
  const isDirectory = entry.kind === 'directory'

  useContextMenu(ref, onClose)

  const run = (fn: () => void) => (event: React.MouseEvent) => {
    event.stopPropagation()
    fn()
  }

  const openSubmenu = (name: Submenu) => run(() => setSubmenu(name))

  const focusOnMount = (node: HTMLButtonElement | null) => {
    node?.focus({ preventScroll: true })
  }

  const submenuTitle = submenu === 'compress' ? labels.compress : labels.moreActions

  return (
    <Portal>
      <div
        ref={ref}
        className="file-context-menu"
        role="menu"
        style={{ left: position.left, top: position.top }}
        onContextMenu={(event) => event.preventDefault()}
      >
        <div className="file-context-menu__level" inert={submenu !== null}>
          <div className="file-context-menu__actions">
            <button type="button" onClick={run(onOpen)} aria-label={labels.open} title={labels.open}>
              <Icon name="arrow" size={14} />
            </button>
            {isDirectory && (
              <button type="button" onClick={run(onOpenInNewTab)} aria-label={labels.openInNewTab} title={labels.openInNewTab}>
                <Icon name="plus" size={14} />
              </button>
            )}
            {canPreview && (
              <button type="button" onClick={run(onPreview)} aria-label={labels.preview} title={labels.preview}>
                <Icon name="eye" size={14} />
              </button>
            )}
            <button type="button" onClick={run(onCopyPath)} aria-label={labels.copyPath} title={labels.copyPath}>
              <Icon name="file" size={14} />
            </button>
          </div>
          <button type="button" className="file-context-menu__main" onClick={run(onOpen)}>
            <Icon name="arrow" size={14} />
            {labels.open}
          </button>
          {isDirectory ? (
            <button type="button" onClick={run(onOpenInNewTab)}>
              <Icon name="plus" size={14} />
              {labels.openInNewTab}
            </button>
          ) : (
            <button type="button" onClick={run(onOpenWith)}>
              <Icon name="grid" size={14} />
              {labels.openWith}
            </button>
          )}
          {canPreview && (
            <button type="button" onClick={run(onPreview)}>
              <Icon name="eye" size={14} />
              {labels.preview}
            </button>
          )}
          <div className="file-context-menu__divider" />
          <button type="button" onClick={run(onCut)}>
            <Icon name="cut" size={14} />
            {labels.cut}
          </button>
          <button type="button" onClick={run(onCopy)}>
            <Icon name="copy" size={14} />
            {labels.copy}
          </button>
          {isDirectory && (
            <button type="button" onClick={run(onPaste)} disabled={!canPaste}>
              <Icon name="paste" size={14} />
              {labels.paste}
            </button>
          )}
          <button type="button" onClick={run(onRename)}>
            <Icon name="rename" size={14} />
            {labels.rename}
          </button>
          <button type="button" onClick={run(onTrash)}>
            <Icon name="trash" size={14} />
            {labels.moveToTrash}
          </button>
          <div className="file-context-menu__divider" />
          {canExtract && (
            <button type="button" onClick={run(onExtract)}>
              <Icon name="download" size={14} />
              {labels.extractHere}
            </button>
          )}
          <button type="button" aria-haspopup="menu" onClick={openSubmenu('compress')}>
            <Icon name="archive" size={14} />
            {labels.compress}
            <span className="file-context-menu__chevron">
              <Icon name="chevron" size={12} />
            </span>
          </button>
          <button type="button" aria-haspopup="menu" onClick={openSubmenu('more')}>
            <Icon name="more" size={14} />
            {labels.moreActions}
            <span className="file-context-menu__chevron">
              <Icon name="chevron" size={12} />
            </span>
          </button>
          <div className="file-context-menu__divider" />
          <button type="button" onClick={run(onProperties)}>
            <Icon name="info" size={14} />
            {labels.properties}
          </button>
        </div>
        {submenu && (
          <div className="file-context-menu__page">
            <button
              type="button"
              role="menuitem"
              ref={focusOnMount}
              className="file-context-menu__back"
              aria-label={labels.backToMenu}
              title={labels.backToMenu}
              onClick={run(() => setSubmenu(null))}
            >
              <Icon name="back" size={14} />
              {submenuTitle}
            </button>
            <div className="file-context-menu__divider" />
            {submenu === 'compress' &&
              ARCHIVE_FORMATS.map((format) => (
                <button type="button" role="menuitem" key={format} onClick={run(() => onCompress(format))}>
                  <Icon name="archive" size={14} />
                  {labels.compressTo.replace('{format}', `.${format}`)}
                </button>
              ))}
            {submenu === 'more' && (
              <>
                {isDirectory && (
                  <>
                    <button type="button" role="menuitem" onClick={run(onOpenTerminal)}>
                      <Icon name="code" size={14} />
                      {labels.openTerminal}
                    </button>
                    <button type="button" role="menuitem" onClick={run(onOpenTerminalRoot)}>
                      <Icon name="code" size={14} />
                      {labels.openTerminalRoot}
                    </button>
                  </>
                )}
                <button type="button" role="menuitem" onClick={run(onCopyPath)}>
                  <Icon name="file" size={14} />
                  {labels.copyPath}
                </button>
                {isDirectory && (
                  <button type="button" role="menuitem" onClick={run(onQuickAccess)}>
                    <Icon name="pin" size={14} />
                    {labels.quickAccess}
                  </button>
                )}
                <button type="button" role="menuitem" onClick={run(onTag)}>
                  <Icon name="tag" size={14} />
                  {labels.tag}
                </button>
                {onToggleDetailsPane && labels.showDetailsPane && (
                  <button type="button" role="menuitemcheckbox" aria-checked={detailsPane} onClick={run(onToggleDetailsPane)}>
                    <Icon name="details" size={14} />
                    {labels.showDetailsPane}
                    {detailsPane && (
                      <span className="menu-check">
                        <Icon name="check" size={12} />
                      </span>
                    )}
                  </button>
                )}
                <div className="file-context-menu__divider" />
                <button type="button" role="menuitem" className="is-danger" onClick={run(onDelete)}>
                  <Icon name="trash" size={14} />
                  {labels.delete_}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </Portal>
  )
}
