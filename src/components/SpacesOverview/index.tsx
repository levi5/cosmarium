import { _try } from 'funcio'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { SPACE_COLORS, SPACE_ICONS } from '../../constants/spaces'
import { useDragScroll } from '../../hooks/useDragScroll'
import { useOpenPin } from '../../hooks/useOpenPin'
import { getDragPayload, isInternalDrag } from '../../lib/dnd'
import { entryIconName } from '../../lib/entryIcon'
import { lastSegment } from '../../lib/format'
import { createTranslator } from '../../lib/i18n'
import { usePreferences } from '../../lib/preferences'
import { spaceLabel, spaceStyle } from '../../lib/spaces'
import { filesystem } from '../../services/tauri/filesystem'
import { type Space, type SpacePin, useSpaceStore } from '../../stores/spaceStore'
import { Icon } from '../base/Icon'
import { ConfirmDialog } from '../ConfirmDialog'
import { PromptDialog } from '../PromptDialog'
import './styles.css'

export function SpacesOverview() {
  const { language } = usePreferences()
  const openPin = useOpenPin()
  const pan = useDragScroll<HTMLDivElement>()
  const navigate = useNavigate()
  const spaces = useSpaceStore((state) => state.spaces)
  const activeId = useSpaceStore((state) => state.activeId)
  const open = useSpaceStore((state) => state.overviewOpen)
  const setOverviewOpen = useSpaceStore((state) => state.setOverviewOpen)
  const setActive = useSpaceStore((state) => state.setActive)
  const addSpace = useSpaceStore((state) => state.addSpace)
  const removeSpace = useSpaceStore((state) => state.removeSpace)
  const updateSpace = useSpaceStore((state) => state.updateSpace)
  const moveSpace = useSpaceStore((state) => state.moveSpace)
  const pin = useSpaceStore((state) => state.pin)
  const unpin = useSpaceStore((state) => state.unpin)
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null)
  const [removing, setRemoving] = useState<Space | null>(null)
  const [picking, setPicking] = useState<string | null>(null)
  const [dropTarget, setDropTarget] = useState<string | null>(null)
  const [dragged, setDragged] = useState<string | null>(null)
  const translateText = createTranslator(language)

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOverviewOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, setOverviewOpen])

  if (!open) return null

  const activate = (id: string) => {
    setActive(id)
    setOverviewOpen(false)
  }

  const choosePin = (space: Space, item: SpacePin) => {
    activate(space.id)
    navigate('/')
    void openPin(item)
  }

  const dropPins = (event: React.DragEvent, spaceId: string) => {
    setDropTarget(null)
    const payload = getDragPayload(event)
    if (!payload) return
    event.preventDefault()
    for (const path of payload.paths) {
      void _try
        .async(() => filesystem.listDirectory(path))
        .then((listing) => pin({ path, name: lastSegment(path, path), kind: listing.isRight() ? 'directory' : 'file' }, spaceId))
    }
  }

  return (
    <section className="spaces-overview" style={{ '--spaces-count': spaces.length } as React.CSSProperties}>
      <button type="button" className="spaces-overview__dismiss" aria-label={translateText('close')} tabIndex={-1} onClick={() => setOverviewOpen(false)} />
      <header className="spaces-overview__head">
        <h2>{translateText('spaces')}</h2>
        <span>{translateText('spacesHint')}</span>
        <button type="button" className="spaces-overview__close" aria-label={translateText('close')} onClick={() => setOverviewOpen(false)}>
          <Icon name="close" size={14} />
        </button>
      </header>

      <div ref={pan.ref} className={`spaces-overview__columns${pan.pannable ? ' is-pannable' : ''}${pan.panning ? ' is-panning' : ''}`} {...pan.handlers}>
        {spaces.map((space, index) => {
          const label = spaceLabel(space, index, translateText('space'))
          return (
            <article
              key={space.id}
              className={`space-column${space.id === activeId ? ' is-active' : ''}${dropTarget === space.id ? ' is-drop-target' : ''}`}
              style={{ animationDelay: `${index * 45}ms`, ...spaceStyle(space) }}
              onDragOver={(event) => {
                if (!isInternalDrag(event) && !dragged) return
                event.preventDefault()
                if (dropTarget !== space.id) setDropTarget(space.id)
              }}
              onDragLeave={() => {
                if (dropTarget === space.id) setDropTarget(null)
              }}
              onDrop={(event) => {
                if (dragged) {
                  event.preventDefault()
                  setDropTarget(null)
                  moveSpace(dragged, space.id)
                  setDragged(null)
                  return
                }
                dropPins(event, space.id)
              }}
            >
              <header className="space-column__head">
                <button
                  type="button"
                  className="space-column__icon"
                  aria-label={translateText('spaceIcon')}
                  title={translateText('spaceIcon')}
                  onClick={() => setPicking(picking === space.id ? null : space.id)}
                >
                  <Icon name={space.icon} size={15} />
                </button>
                <button type="button" className="space-column__name" onClick={() => activate(space.id)}>
                  {label}
                </button>
                <button
                  type="button"
                  className="space-column__action"
                  aria-label={translateText('renameSpace')}
                  title={translateText('renameSpace')}
                  onClick={() => setRenaming({ id: space.id, name: space.name })}
                >
                  <Icon name="rename" size={13} />
                </button>
              </header>

              {picking === space.id && (
                <div className="space-column__picker">
                  <div className="space-column__icons">
                    {SPACE_ICONS.map((icon) => (
                      <button
                        type="button"
                        key={icon}
                        className="space-column__icon"
                        aria-current={icon === space.icon}
                        aria-label={icon}
                        onClick={() => updateSpace(space.id, { icon })}
                      >
                        <Icon name={icon} size={15} />
                      </button>
                    ))}
                  </div>
                  <div className="space-column__colors">
                    <button
                      type="button"
                      className="space-column__color"
                      aria-current={!space.color}
                      aria-label={translateText('spaceColorDefault')}
                      title={translateText('spaceColorDefault')}
                      onClick={() => updateSpace(space.id, { color: null })}
                    >
                      <Icon name="close" size={11} />
                    </button>
                    {SPACE_COLORS.map((color) => (
                      <button
                        type="button"
                        key={color}
                        className="space-column__color"
                        style={{ background: color }}
                        aria-current={color === space.color}
                        aria-label={`${translateText('spaceColor')} ${color}`}
                        onClick={() => updateSpace(space.id, { color })}
                      />
                    ))}
                  </div>
                </div>
              )}

              <div className="space-column__items">
                {space.pins.map((item) => (
                  <div className="space-column__item" key={item.path}>
                    <button type="button" className="nav-item" title={item.path} onClick={() => choosePin(space, item)}>
                      <span className="nav-icon">
                        <Icon name={entryIconName(item.name, item.kind ?? 'directory')} size={16} />
                      </span>
                      <span className="nav-item__label">{item.name}</span>
                    </button>
                    <button
                      type="button"
                      className="space-column__action space-column__unpin"
                      aria-label={translateText('unpinQuickAccess')}
                      title={translateText('unpinQuickAccess')}
                      onClick={() => unpin(item.path, space.id)}
                    >
                      <Icon name="pin" size={12} />
                    </button>
                  </div>
                ))}
                {!space.pins.length && <p className="space-column__empty">{translateText('spaceEmpty')}</p>}
              </div>

              <footer className="space-column__foot">
                <button
                  type="button"
                  className="space-column__action"
                  draggable
                  aria-label={translateText('reorderSpace')}
                  title={translateText('reorderSpace')}
                  onDragStart={() => setDragged(space.id)}
                  onDragEnd={() => {
                    setDragged(null)
                    setDropTarget(null)
                  }}
                >
                  <Icon name="sort" size={13} />
                </button>
                <button
                  type="button"
                  className="space-column__action"
                  disabled={spaces.length < 2}
                  aria-label={translateText('removeSpace')}
                  title={translateText('removeSpace')}
                  onClick={() => (space.pins.length ? setRemoving(space) : removeSpace(space.id))}
                >
                  <Icon name="trash" size={13} />
                </button>
              </footer>
            </article>
          )
        })}
      </div>

      <button type="button" className="spaces-overview__add" aria-label={translateText('newSpace')} title={translateText('newSpace')} onClick={addSpace}>
        <Icon name="plus" size={16} />
      </button>

      {renaming && (
        <PromptDialog
          title={translateText('renameSpace')}
          initialValue={renaming.name}
          placeholder={translateText('space')}
          confirmLabel={translateText('save')}
          cancelLabel={translateText('cancel')}
          allowEmpty
          onSubmit={(name) => {
            updateSpace(renaming.id, { name })
            setRenaming(null)
          }}
          onClose={() => setRenaming(null)}
        />
      )}

      {removing && (
        <ConfirmDialog
          title={translateText('removeSpace')}
          message={translateText('removeSpaceMessage')
            .replace('{name}', spaceLabel(removing, spaces.indexOf(removing), translateText('space')))
            .replace('{count}', String(removing.pins.length))}
          confirmLabel={translateText('removeSpace')}
          cancelLabel={translateText('cancel')}
          danger
          onConfirm={() => {
            removeSpace(removing.id)
            setRemoving(null)
          }}
          onClose={() => setRemoving(null)}
        />
      )}
    </section>
  )
}
