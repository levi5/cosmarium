import { useState } from 'react'
import type { ViewMode } from '../../constants/view'
import { useContextMenu } from '../../hooks/useContextMenu'
import { useMenuPosition } from '../../hooks/useMenuPosition'
import { Icon } from '../base/Icon'
import { ARCHIVE_FORMATS, type ArchiveFormat } from '../FileTools/formats'
import './styles.css'
import { Portal } from '../base/Portal'

type Labels = {
  newFolder: string
  newFile: string
  paste: string
  refresh: string
  copyCurrentPath: string
  openTerminal: string
  openTerminalRoot: string
  grid: string
  list: string
  details: string
  compact: string
  showHidden: string
  showDetailsPane: string
  selectAll: string
  invertSelection: string
  clearSelection: string
  compressFolder: string
  compressTo: string
  emptyTrash?: string
}

type Props = {
  anchorX: number
  anchorY: number
  canPaste: boolean
  canSelect: boolean
  hasSelection: boolean
  showHidden: boolean
  view: ViewMode
  detailsPane: boolean
  canShowDetailsPane: boolean
  canCreate?: boolean
  labels: Labels
  onNewFolder: () => void
  onNewFile: () => void
  onPaste: () => void
  onSelectAll: () => void
  onInvertSelection: () => void
  onClearSelection: () => void
  onCompressFolder: (format: ArchiveFormat) => void
  onRefresh: () => void
  onCopyCurrentPath: () => void
  onOpenTerminal: () => void
  onOpenTerminalRoot: () => void
  onGrid: () => void
  onList: () => void
  onDetails: () => void
  onCompact: () => void
  onToggleHidden: () => void
  onToggleDetailsPane: () => void
  onEmptyTrash?: () => void
  onClose: () => void
}

export function BackgroundContextMenu({
  anchorX,
  anchorY,
  canPaste,
  canSelect,
  hasSelection,
  showHidden,
  view,
  detailsPane,
  canShowDetailsPane,
  canCreate = true,
  labels,
  onNewFolder,
  onNewFile,
  onPaste,
  onSelectAll,
  onInvertSelection,
  onClearSelection,
  onCompressFolder,
  onRefresh,
  onCopyCurrentPath,
  onOpenTerminal,
  onOpenTerminalRoot,
  onGrid,
  onList,
  onDetails,
  onCompact,
  onToggleHidden,
  onToggleDetailsPane,
  onEmptyTrash,
  onClose
}: Props) {
  const { ref, position } = useMenuPosition(anchorX, anchorY)
  const [compressOpen, setCompressOpen] = useState(false)

  useContextMenu(ref, onClose)

  const run = (fn: () => void) => (event: React.MouseEvent) => {
    event.stopPropagation()
    fn()
  }

  return (
    <Portal>
      <div
        ref={ref}
        className="background-context-menu"
        role="menu"
        style={{ left: position.left, top: position.top }}
        onContextMenu={(event) => event.preventDefault()}
      >
        <div className="background-context-menu__level" inert={compressOpen}>
          {canCreate && (
            <>
              <button type="button" onClick={run(onNewFolder)}>
                <Icon name="plus" size={14} />
                {labels.newFolder}
              </button>
              <button type="button" onClick={run(onNewFile)}>
                <Icon name="file" size={14} />
                {labels.newFile}
              </button>
            </>
          )}
          <button type="button" onClick={run(onPaste)} disabled={!canPaste}>
            <Icon name="paste" size={14} />
            {labels.paste}
          </button>
          <button type="button" onClick={run(onSelectAll)} disabled={!canSelect}>
            <Icon name="check" size={14} />
            {labels.selectAll}
          </button>
          <button type="button" onClick={run(onInvertSelection)} disabled={!canSelect}>
            <Icon name="arrow" size={14} />
            {labels.invertSelection}
          </button>
          <button type="button" onClick={run(onClearSelection)} disabled={!hasSelection}>
            <Icon name="close" size={14} />
            {labels.clearSelection}
          </button>
          <button type="button" aria-haspopup="menu" onClick={run(() => setCompressOpen(true))}>
            <Icon name="archive" size={14} />
            {labels.compressFolder}
            <span className="background-context-menu__chevron">
              <Icon name="chevron" size={12} />
            </span>
          </button>
          <div className="background-context-menu__divider" />
          <button type="button" onClick={run(onOpenTerminal)}>
            <Icon name="code" size={14} />
            {labels.openTerminal}
          </button>
          <button type="button" onClick={run(onOpenTerminalRoot)}>
            <Icon name="code" size={14} />
            {labels.openTerminalRoot}
          </button>
          <div className="background-context-menu__divider" />
          <button type="button" onClick={run(onRefresh)}>
            <Icon name="refresh" size={14} />
            {labels.refresh}
          </button>
          <button type="button" onClick={run(onCopyCurrentPath)}>
            <Icon name="file" size={14} />
            {labels.copyCurrentPath}
          </button>
          <button type="button" onClick={run(onToggleHidden)}>
            <Icon name="eye" size={14} />
            {labels.showHidden}
            {showHidden && (
              <span className="menu-check">
                <Icon name="check" size={12} />
              </span>
            )}
          </button>
          <div className="background-context-menu__divider" />
          {(
            [
              ['grid', onGrid, labels.grid],
              ['list', onList, labels.list],
              ['details', onDetails, labels.details],
              ['compact', onCompact, labels.compact]
            ] as const
          ).map(([mode, action, label]) => (
            <button type="button" key={mode} onClick={run(action)}>
              <Icon name={mode === 'grid' ? 'grid' : mode === 'list' ? 'list' : 'info'} size={14} />
              {label}
              {view === mode && (
                <span className="menu-check">
                  <Icon name="check" size={12} />
                </span>
              )}
            </button>
          ))}
          {onEmptyTrash && (
            <>
              <div className="background-context-menu__divider" />
              <button type="button" className="is-danger" onClick={run(onEmptyTrash)}>
                <Icon name="broom" size={14} />
                {labels.emptyTrash}
              </button>
            </>
          )}
          {canShowDetailsPane && (
            <>
              <div className="background-context-menu__divider" />
              <button type="button" onClick={run(onToggleDetailsPane)}>
                <Icon name="info" size={14} />
                {labels.showDetailsPane}
                {detailsPane && (
                  <span className="menu-check">
                    <Icon name="check" size={12} />
                  </span>
                )}
              </button>
            </>
          )}
        </div>
        {compressOpen && (
          <div className="background-context-menu__page">
            <button
              type="button"
              role="menuitem"
              ref={(node) => node?.focus({ preventScroll: true })}
              className="background-context-menu__back"
              onClick={run(() => setCompressOpen(false))}
            >
              <Icon name="back" size={14} />
              {labels.compressFolder}
            </button>
            <div className="background-context-menu__divider" />
            {ARCHIVE_FORMATS.map((format) => (
              <button type="button" role="menuitem" key={format} onClick={run(() => onCompressFolder(format))}>
                <Icon name="archive" size={14} />
                {labels.compressTo.replace('{format}', `.${format}`)}
              </button>
            ))}
          </div>
        )}
      </div>
    </Portal>
  )
}
