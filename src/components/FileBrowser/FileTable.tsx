import { useMemo, useRef, useState } from 'react'
import { type FileIconSize, ICON_PX, ROW_ANIMATION_MAX_INDEX, ROW_ANIMATION_STEP_MS, type ViewMode } from '../../constants/view'
import { useRowNavigation } from '../../hooks/useRowNavigation'
import { useVirtualList } from '../../hooks/useVirtualList'
import { endHtmlDrag, getDragPayload, isInternalDrag, markDropTarget, setDragPayload, startNativeDrag } from '../../lib/dnd'
import type { Tag } from '../../lib/organizer'
import { isEditableTarget } from '../../lib/shortcuts'
import type { FileEntry, SortDirection, SortKey } from '../../types/explorer'
import { Icon } from '../base/Icon'
import { FileRow, type RowHandlers } from './FileRow'
import type { InlineRenameState } from './InlineRename'

export type FileRowModel = {
  entry: FileEntry
  tags: Tag[]
  isSelected: boolean
  isActive: boolean
}

type Props = {
  rows: FileRowModel[]
  view: ViewMode
  iconSize: FileIconSize
  language: string
  labels: { name: string; modified: string; accessed: string; type: string; size: string; file: string; fileType: string }
  folderLabel: string
  sortKey?: SortKey
  sortDirection?: SortDirection
  onSortColumn?: (key: SortKey, direction: SortDirection) => void
  showSize: boolean
  folderSizes: Record<string, number>
  virtualize?: boolean
  currentPath: string
  selectedPaths: string[]
  activePath: string | null
  rename?: InlineRenameState
  onDrop: (paths: string[], dest: string, cut: boolean) => void
  onSelect: (event: React.MouseEvent<HTMLElement>, entry: FileEntry) => void
  onSelectPaths: (paths: string[]) => void
  onFocusEntry: (entry: FileEntry) => void
  onOpen: (entry: FileEntry) => void
  onContextMenu: (event: React.MouseEvent<HTMLElement>, entry: FileEntry) => void
  onUnassign: (entry: FileEntry, tagId: string) => void
  onBackgroundMenu: (event: React.MouseEvent<HTMLElement>) => void
}

const DESCENDING_FIRST: ReadonlySet<SortKey> = new Set<SortKey>(['modified', 'created', 'accessed', 'size'])

type ColumnSort = { key?: SortKey; direction: SortDirection; onSort: (key: SortKey, direction: SortDirection) => void }

function SortableColumn({ sort, column, label, className }: { sort: ColumnSort | null; column: SortKey; label: string; className?: string }) {
  if (!sort) return <span className={className}>{label}</span>
  const isActive = sort.key === column
  const next: SortDirection = isActive ? (sort.direction === 'asc' ? 'desc' : 'asc') : DESCENDING_FIRST.has(column) ? 'desc' : 'asc'
  return (
    <button
      type="button"
      className={`file-table__col ${isActive ? 'file-table__col--active' : ''} ${className ?? ''}`.trim()}
      data-sort={isActive ? sort.direction : undefined}
      aria-pressed={isActive}
      title={label}
      onClick={() => sort.onSort(column, next)}
    >
      <span className="file-table__col-label">{label}</span>
      {isActive && <Icon name={sort.direction === 'asc' ? 'chevronUp' : 'chevronDown'} size={12} />}
    </button>
  )
}

const ROW_HEIGHT = 42
const HEADER_HEIGHT = 36
const COMPACT_HEADER_HEIGHT = 26
const GRID_ROW_HEIGHT = 96
const GRID_GAP = 12
const VIRTUALIZE_THRESHOLD = 200
const COMPACT_PADDING = 12
const NO_SIBLINGS: string[] = []

export function FileTable({
  rows,
  view,
  iconSize,
  language,
  labels,
  folderLabel,
  sortKey,
  sortDirection = 'asc',
  onSortColumn,
  showSize,
  folderSizes,
  virtualize = true,
  currentPath,
  selectedPaths,
  activePath,
  rename,
  onDrop,
  onSelect,
  onSelectPaths,
  onFocusEntry,
  onOpen,
  onContextMenu,
  onUnassign,
  onBackgroundMenu
}: Props) {
  const isGrid = view === 'grid'
  const isCompact = view === 'compact'
  const isDetails = view === 'details'
  const compactRowHeight = ICON_PX[iconSize] + COMPACT_PADDING
  const rowHeight = isCompact ? compactRowHeight : ROW_HEIGHT
  const headerHeight = isCompact ? COMPACT_HEADER_HEIGHT : HEADER_HEIGHT
  const [dragOver, setDragOver] = useState<string | null>(null)
  const draggingPath = useRef<string | null>(null)
  const gridRowHeight = Math.max(GRID_ROW_HEIGHT, ICON_PX[iconSize] + 74) + GRID_GAP
  const useWindowing = virtualize && rows.length > VIRTUALIZE_THRESHOLD
  const {
    window: range,
    scrollRef,
    onScroll,
    columns
  } = useVirtualList({
    count: rows.length,
    itemHeight: isGrid ? gridRowHeight : rowHeight,
    enabled: useWindowing,
    grid: isGrid
  })
  const visible = useWindowing ? rows.slice(range.start, range.start + range.count) : rows
  const gridTemplateRows =
    isGrid && useWindowing
      ? [
          range.paddingTop > 0 ? `${range.paddingTop - GRID_GAP}px` : '',
          `repeat(${Math.max(1, Math.ceil(visible.length / columns))}, ${gridRowHeight - GRID_GAP}px)`,
          range.paddingBottom > 0 ? `${range.paddingBottom - GRID_GAP}px` : ''
        ]
          .filter(Boolean)
          .join(' ')
      : undefined
  const paths = useMemo(() => rows.map((row) => row.entry.path), [rows])
  const names = useMemo(() => rows.map((row) => row.entry.name), [rows])
  const { tabIndexFor, onRowFocus, handleKeyDown } = useRowNavigation({
    paths,
    activePath,
    rowHeight: isGrid ? gridRowHeight : rowHeight,
    headerHeight: isGrid ? 16 : headerHeight,
    columns,
    scrollRef,
    onSelect: onSelectPaths,
    onActivate: (path) => {
      const row = rows.find((item) => item.entry.path === path)
      if (row) onFocusEntry(row.entry)
    }
  })

  const latest = useRef({ currentPath, selectedPaths, onSelect, onOpen, onContextMenu, onUnassign, onDrop, onRowFocus, onFocusEntry })
  latest.current = { currentPath, selectedPaths, onSelect, onOpen, onContextMenu, onUnassign, onDrop, onRowFocus, onFocusEntry }
  const handlers = useMemo<RowHandlers>(
    () => ({
      onSelect: (event, entry) => latest.current.onSelect(event, entry),
      onOpen: (entry) => latest.current.onOpen(entry),
      onContextMenu: (event, entry) => latest.current.onContextMenu(event, entry),
      onUnassign: (entry, tagId) => latest.current.onUnassign(entry, tagId),
      onFocus: (rowIndex, entry) => {
        latest.current.onRowFocus(rowIndex)
        latest.current.onFocusEntry(entry)
      },
      onDragStart: (event, entry) => {
        const selected = latest.current.selectedPaths
        const dragged = selected.includes(entry.path) ? selected : [entry.path]
        setDragPayload(event, dragged)
        draggingPath.current = entry.path
        startNativeDrag(event, dragged)
      },
      onDragEnd: () => {
        draggingPath.current = null
        endHtmlDrag()
      },
      onDragOver: (event, entry) => {
        if (entry.kind !== 'directory' || draggingPath.current === latest.current.currentPath || !isInternalDrag(event)) return
        if (draggingPath.current === entry.path) return
        event.preventDefault()
        event.stopPropagation()
        markDropTarget(event, true)
        setDragOver((current) => (current === entry.path ? current : entry.path))
      },
      onDragLeave: (entry) => setDragOver((current) => (current === entry.path ? null : current)),
      onDrop: (event, entry) => {
        if (entry.kind !== 'directory' || draggingPath.current === latest.current.currentPath) return
        const payload = getDragPayload(event)
        if (!payload) return
        if (payload.paths.includes(entry.path)) return
        event.preventDefault()
        event.stopPropagation()
        setDragOver(null)
        latest.current.onDrop(payload.paths, entry.path, !payload.copy)
      }
    }),
    []
  )
  const rowLabels = useMemo(() => ({ file: labels.file, fileType: labels.fileType }), [labels.file, labels.fileType])
  const columnSort = useMemo<ColumnSort | null>(
    () => (onSortColumn ? { key: sortKey, direction: sortDirection, onSort: onSortColumn } : null),
    [onSortColumn, sortKey, sortDirection]
  )

  return (
    <div
      ref={scrollRef}
      data-native-drop-path={currentPath}
      className={`file-table is-drop-surface file-table--${view} ${showSize ? '' : 'file-table--no-size'} ${useWindowing ? 'file-table--windowed' : ''}`}
      style={
        isGrid
          ? ({ '--grid-icon-size': `${ICON_PX[iconSize]}px`, gridTemplateRows } as React.CSSProperties)
          : isCompact
            ? ({ '--row-h': `${rowHeight}px` } as React.CSSProperties)
            : undefined
      }
      role="listbox"
      aria-multiselectable
      aria-label="Files"
      onScroll={onScroll}
      onKeyDown={(event) => {
        if (isEditableTarget(event.target)) return
        handleKeyDown(event)
      }}
      onContextMenu={(event) => {
        if (event.target === event.currentTarget) onBackgroundMenu(event)
      }}
      onDragOver={(event) => {
        if (draggingPath.current === currentPath || !isInternalDrag(event)) return
        event.preventDefault()
        markDropTarget(event, true)
      }}
      onDrop={(event) => {
        const payload = getDragPayload(event)
        if (!payload) return
        event.preventDefault()
        setDragOver(null)
        onDrop(payload.paths, currentPath, !payload.copy)
      }}
    >
      {!isGrid && (
        <div className="file-table__header">
          <SortableColumn sort={columnSort} column="name" label={labels.name} />
          {!isCompact && <SortableColumn sort={columnSort} column="modified" label={labels.modified} />}
          {isDetails && <SortableColumn sort={columnSort} column="accessed" label={labels.accessed} className="file-col-accessed" />}
          {!isCompact && <SortableColumn sort={columnSort} column="type" label={labels.type} />}
          {!isCompact && showSize && <SortableColumn sort={columnSort} column="size" label={labels.size} />}
        </div>
      )}
      {useWindowing && range.paddingTop > 0 && (
        <div style={{ height: range.paddingTop - (isGrid ? GRID_GAP : 0), gridColumn: isGrid ? '1 / -1' : undefined }} aria-hidden="true" />
      )}
      {visible.map((row, index) => {
        const rowIndex = range.start + index
        const editing = rename?.path === row.entry.path
        return (
          <FileRow
            key={row.entry.path}
            entry={row.entry}
            tags={row.tags}
            isSelected={row.isSelected}
            isActive={row.isActive}
            isDropTarget={dragOver === row.entry.path}
            rowIndex={rowIndex}
            tabIndex={tabIndexFor(rowIndex)}
            setSize={rows.length}
            animationDelay={useWindowing ? undefined : `${Math.min(index, ROW_ANIMATION_MAX_INDEX) * ROW_ANIMATION_STEP_MS}ms`}
            isGrid={isGrid}
            isCompact={isCompact}
            isDetails={isDetails}
            showSize={showSize}
            iconSize={iconSize}
            language={language}
            labels={rowLabels}
            folderLabel={folderLabel}
            folderSize={row.entry.kind === 'directory' ? folderSizes[row.entry.path] : undefined}
            rename={editing ? rename : undefined}
            siblings={editing ? names : NO_SIBLINGS}
            handlers={handlers}
          />
        )
      })}
      {useWindowing && range.paddingBottom > 0 && (
        <div style={{ height: range.paddingBottom - (isGrid ? GRID_GAP : 0), gridColumn: isGrid ? '1 / -1' : undefined }} aria-hidden="true" />
      )}
    </div>
  )
}
