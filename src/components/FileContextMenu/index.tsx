import { useContextMenu } from '../../hooks/useContextMenu'
import { useMenuPosition } from '../../hooks/useMenuPosition'
import type { FileEntry } from '../../lib/files'
import { ARCHIVE_FORMATS, type ArchiveFormat } from '../FileTools/formats'
import { Icon } from '../base/Icon'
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
  extractHere: string
  properties: string
  showDetailsPane?: string
}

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
  const isDirectory = entry.kind === 'directory'

  useContextMenu(ref, onClose)

  const run = (fn: () => void) => (event: React.MouseEvent) => {
    event.stopPropagation()
    fn()
  }

  return (
    <Portal>
      <div
        ref={ref}
        className="file-context-menu"
        role="menu"
        style={{ left: position.left, top: position.top }}
        onContextMenu={(event) => event.preventDefault()}
      >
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
        {isDirectory && (
          <button type="button" onClick={run(onOpenInNewTab)}>
            <Icon name="plus" size={14} />
            {labels.openInNewTab}
          </button>
        )}
        {!isDirectory && (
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
        {isDirectory && (
          <>
            <button type="button" onClick={run(onOpenTerminal)}>
              <Icon name="code" size={14} />
              {labels.openTerminal}
            </button>
            <button type="button" onClick={run(onOpenTerminalRoot)}>
              <Icon name="code" size={14} />
              {labels.openTerminalRoot}
            </button>
          </>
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
        <button type="button" className="is-danger" onClick={run(onDelete)}>
          <Icon name="trash" size={14} />
          {labels.delete_}
        </button>
        <div className="file-context-menu__divider" />
        <button type="button" onClick={run(onCopyPath)}>
          <Icon name="file" size={14} />
          {labels.copyPath}
        </button>
        <div className="file-context-menu__divider" />
        {isDirectory && (
          <button type="button" onClick={run(onQuickAccess)}>
            <Icon name="pin" size={14} />
            {labels.quickAccess}
          </button>
        )}
        <button type="button" onClick={run(onTag)}>
          <Icon name="tag" size={14} />
          {labels.tag}
        </button>
        <div className="file-context-menu__divider" />
        {ARCHIVE_FORMATS.map((format) => (
          <button type="button" key={format} onClick={run(() => onCompress(format))}>
            <Icon name="archive" size={14} />
            {labels.compressTo.replace('{format}', `.${format}`)}
          </button>
        ))}
        {canExtract && (
          <button type="button" onClick={run(onExtract)}>
            <Icon name="download" size={14} />
            {labels.extractHere}
          </button>
        )}
        <div className="file-context-menu__divider" />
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
        <button type="button" onClick={run(onProperties)}>
          <Icon name="info" size={14} />
          {labels.properties}
        </button>
      </div>
    </Portal>
  )
}
