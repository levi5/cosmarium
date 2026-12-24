import { useRef } from 'react'
import { type FileIconSize, ICON_PX, type ViewMode } from '../../constants/view'
import { useRowNavigation } from '../../hooks/useRowNavigation'
import { endHtmlDrag, setDragPayload, startNativeDrag } from '../../lib/dnd'
import { formatDate } from '../../lib/format'
import { recencyOf } from '../../lib/search'
import { isEditableTarget } from '../../lib/shortcuts'
import type { FileEntry } from '../../types/explorer'
import { FileIcon } from '../FileIcon'
import { InlineRename, type InlineRenameState } from './InlineRename'

export type RecentsRowModel = {
  entry: FileEntry
  isSelected: boolean
  isActive: boolean
}

type Props = {
  rows: RecentsRowModel[]
  view: ViewMode
  iconSize: FileIconSize
  language: string
  activePath: string | null
  rename?: InlineRenameState
  onSelect: (event: React.MouseEvent<HTMLElement>, entry: FileEntry) => void
  onSelectPaths: (paths: string[]) => void
  onFocusEntry: (entry: FileEntry) => void
  onOpen: (entry: FileEntry) => void
  onContextMenu: (event: React.MouseEvent<HTMLElement>, entry: FileEntry) => void
  onBackgroundMenu: (event: React.MouseEvent<HTMLElement>) => void
}

const ROW_HEIGHT = 42
const GRID_ROW_HEIGHT = 96

export function RecentsList({
  rows,
  view,
  iconSize,
  language,
  activePath,
  rename,
  onSelect,
  onSelectPaths,
  onFocusEntry,
  onOpen,
  onContextMenu,
  onBackgroundMenu
}: Props) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const isGrid = view === 'grid'
  const paths = rows.map((row) => row.entry.path)
  const names = rows.map((row) => row.entry.name)
  const isEditing = (entry: FileEntry) => rename?.path === entry.path
  const { tabIndexFor, onRowFocus, handleKeyDown } = useRowNavigation({
    paths,
    activePath,
    rowHeight: isGrid ? GRID_ROW_HEIGHT : ROW_HEIGHT,
    headerHeight: 0,
    scrollRef,
    onSelect: onSelectPaths,
    onActivate: (path) => {
      const row = rows.find((item) => item.entry.path === path)
      if (row) onFocusEntry(row.entry)
    }
  })
  const onListKeyDown = (event: React.KeyboardEvent) => {
    if (isEditableTarget(event.target)) return
    handleKeyDown(event)
  }

  const rowEvents = (entry: FileEntry, index: number) => ({
    draggable: !isEditing(entry),
    'data-native-drop-path': entry.kind === 'directory' ? entry.path : undefined,
    onDragStart: (event: React.DragEvent) => {
      const selected = rows.filter((row) => row.isSelected).map((row) => row.entry.path)
      const paths = selected.includes(entry.path) ? selected : [entry.path]
      setDragPayload(event, paths)
      startNativeDrag(event, paths)
    },
    onDragEnd: endHtmlDrag,
    onClick: (event: React.MouseEvent<HTMLElement>) => onSelect(event, entry),
    onDoubleClick: () => onOpen(entry),
    onKeyDown: (event: React.KeyboardEvent) => {
      if (isEditing(entry)) return
      if (event.key === 'Enter') {
        event.preventDefault()
        onOpen(entry)
      }
    },
    onFocus: () => {
      onRowFocus(index)
      onFocusEntry(entry)
    },
    onContextMenu: (event: React.MouseEvent<HTMLElement>) => onContextMenu(event, entry)
  })

  const nameCell = (entry: FileEntry, clamp: boolean) =>
    isEditing(entry) && rename ? (
      <InlineRename key={rename.path} state={rename} originalName={entry.name} kind={entry.kind} siblings={names} wrap={isGrid} />
    ) : (
      <span className="file-title" title={entry.name}>
        {clamp ? <span className="file-title__text">{entry.name}</span> : entry.name}
      </span>
    )

  if (isGrid) {
    return (
      <div
        ref={scrollRef}
        className="file-table file-table--grid file-table--compact-grid"
        style={{ '--grid-icon-size': `${ICON_PX[iconSize]}px` } as React.CSSProperties}
        role="listbox"
        aria-multiselectable
        onKeyDown={onListKeyDown}
      >
        {rows.map((row, index) => (
          <div
            role="option"
            tabIndex={tabIndexFor(index)}
            data-row-index={index}
            aria-selected={row.isSelected}
            key={row.entry.path}
            className={`file-row ${row.isSelected && !isEditing(row.entry) ? 'is-selected' : ''} ${row.isActive && !isEditing(row.entry) ? 'is-active' : ''} ${isEditing(row.entry) ? 'is-renaming' : ''}`}
            {...rowEvents(row.entry, index)}
          >
            <div className="file-name">
              <FileIcon entry={row.entry} size={iconSize} />
              {nameCell(row.entry, true)}
            </div>
          </div>
        ))}
      </div>
    )
  }

  return (
    <div
      ref={scrollRef}
      className="recents-list"
      role="listbox"
      aria-multiselectable
      onKeyDown={onListKeyDown}
      onContextMenu={(event) => {
        if (event.target === event.currentTarget) onBackgroundMenu(event)
      }}
    >
      {rows.map((row, index) => (
        <div
          role="option"
          tabIndex={tabIndexFor(index)}
          data-row-index={index}
          aria-selected={row.isSelected}
          key={row.entry.path}
          className={`recents-row ${row.isSelected && !isEditing(row.entry) ? 'is-selected' : ''} ${row.isActive && !isEditing(row.entry) ? 'is-active' : ''} ${isEditing(row.entry) ? 'is-renaming' : ''}`}
          {...rowEvents(row.entry, index)}
        >
          <span className="recents-row__name">
            <FileIcon entry={row.entry} size={iconSize} />
            {nameCell(row.entry, false)}
          </span>
          <span className="recents-row__date">{formatDate(recencyOf(row.entry), language)}</span>
          <span className="recents-row__path" title={row.entry.path}>
            {row.entry.path}
          </span>
        </div>
      ))}
    </div>
  )
}
