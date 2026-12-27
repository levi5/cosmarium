import { memo } from 'react'
import type { FileIconSize } from '../../constants/view'
import { entryType, formatDate, formatSize } from '../../lib/format'
import type { Tag } from '../../lib/organizer'
import type { FileEntry } from '../../types/explorer'
import { Icon } from '../base/Icon'
import { FileIcon } from '../FileIcon'
import { TagGlyph, tagTextLabel } from '../TagGlyph'
import { InlineRename, type InlineRenameState } from './InlineRename'

export type RowHandlers = {
  onSelect: (event: React.MouseEvent<HTMLElement>, entry: FileEntry) => void
  onOpen: (entry: FileEntry) => void
  onFocus: (rowIndex: number, entry: FileEntry) => void
  onContextMenu: (event: React.MouseEvent<HTMLElement>, entry: FileEntry) => void
  onUnassign: (entry: FileEntry, tagId: string) => void
  onDragStart: (event: React.DragEvent<HTMLElement>, entry: FileEntry) => void
  onDragEnd: () => void
  onDragOver: (event: React.DragEvent<HTMLElement>, entry: FileEntry) => void
  onDragLeave: (entry: FileEntry) => void
  onDrop: (event: React.DragEvent<HTMLElement>, entry: FileEntry) => void
}

export type RowLabels = { file: string; fileType: string }

type Props = {
  entry: FileEntry
  tags: Tag[]
  isSelected: boolean
  isActive: boolean
  isDropTarget: boolean
  rowIndex: number
  tabIndex: number
  setSize: number
  animationDelay: string | undefined
  isGrid: boolean
  isCompact: boolean
  isDetails: boolean
  showSize: boolean
  iconSize: FileIconSize
  language: string
  labels: RowLabels
  folderLabel: string
  folderSize: number | undefined
  rename: InlineRenameState | undefined
  siblings: string[]
  handlers: RowHandlers
}

function TagDots({ tags }: { tags: Tag[] }) {
  if (tags.length === 0) return null
  return (
    <span className="file-tagdots">
      {tags.map((tag) => (
        <i key={tag.id} title={tagTextLabel(tag)} style={{ background: tag.color }} />
      ))}
    </span>
  )
}

function sizeText(entry: FileEntry, folderSize: number | undefined, language: string): string {
  if (entry.kind !== 'directory') return formatSize(entry.size, language)
  return folderSize === undefined ? '' : formatSize(folderSize, language)
}

function FileRowView({
  entry,
  tags,
  isSelected,
  isActive,
  isDropTarget,
  rowIndex,
  tabIndex,
  setSize,
  animationDelay,
  isGrid,
  isCompact,
  isDetails,
  showSize,
  iconSize,
  language,
  labels,
  folderLabel,
  folderSize,
  rename,
  siblings,
  handlers
}: Props) {
  const editing = Boolean(rename)
  return (
    <div
      role="option"
      tabIndex={tabIndex}
      data-row-index={rowIndex}
      aria-selected={isSelected}
      aria-setsize={setSize}
      aria-posinset={rowIndex + 1}
      data-native-drop-path={entry.kind === 'directory' ? entry.path : undefined}
      draggable={!editing}
      className={`file-row ${isSelected && !editing ? 'is-selected' : ''} ${isActive && !editing ? 'is-active' : ''} ${isDropTarget ? 'is-drop-target' : ''} ${editing ? 'is-renaming' : ''}`}
      style={animationDelay === undefined ? undefined : { animationDelay }}
      onClick={(event) => handlers.onSelect(event, entry)}
      onDoubleClick={() => handlers.onOpen(entry)}
      onKeyDown={(event) => {
        if (editing) return
        if (event.key === 'Enter') {
          event.preventDefault()
          handlers.onOpen(entry)
        }
      }}
      onFocus={() => handlers.onFocus(rowIndex, entry)}
      onContextMenu={(event) => handlers.onContextMenu(event, entry)}
      onDragStart={(event) => handlers.onDragStart(event, entry)}
      onDragEnd={handlers.onDragEnd}
      onDragOver={(event) => handlers.onDragOver(event, entry)}
      onDragLeave={() => handlers.onDragLeave(entry)}
      onDrop={(event) => handlers.onDrop(event, entry)}
    >
      <div className="file-name">
        <FileIcon entry={entry} size={iconSize} />
        {rename ? (
          <InlineRename key={rename.path} state={rename} originalName={entry.name} kind={entry.kind} siblings={siblings} wrap={isGrid} />
        ) : (
          <span className="file-title" title={entry.name}>
            <span className="file-title__text">{entry.name}</span>
          </span>
        )}
        {!isGrid &&
          !editing &&
          !isCompact &&
          tags.map((tag) => (
            <span key={tag.id} className="file-tag" style={{ '--tag-color': tag.color } as React.CSSProperties}>
              <TagGlyph tag={tag} /> {tag.name}
              <button
                type="button"
                className="file-tag__remove"
                aria-label={tag.name}
                title={tag.name}
                onClick={(event) => {
                  event.stopPropagation()
                  handlers.onUnassign(entry, tag.id)
                }}
              >
                <Icon name="close" size={10} />
              </button>
            </span>
          ))}
      </div>
      {isGrid && <TagDots tags={tags} />}
      {!isCompact && <span className="file-meta">{formatDate(entry.modified, language)}</span>}
      {isDetails && !isCompact && <span className="file-meta file-meta--accessed">{formatDate(entry.accessed, language)}</span>}
      {!isCompact && <span className="file-meta">{entryType(entry, folderLabel, labels.file, labels.fileType)}</span>}
      {!isCompact && showSize && <span className="file-meta">{sizeText(entry, folderSize, language)}</span>}
    </div>
  )
}

export const FileRow = memo(FileRowView)
