import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { SPACE_ICONS } from '../../constants/spaces'
import { getDragPayload, isInternalDrag } from '../../lib/dnd'
import { useFileWorkspace } from '../../lib/files'
import { lastSegment } from '../../lib/format'
import { createTranslator } from '../../lib/i18n'
import { usePreferences } from '../../lib/preferences'
import { spaceLabel } from '../../lib/spaces'
import { filesystem } from '../../services/tauri/filesystem'
import { type Space, useSpaceStore } from '../../stores/spaceStore'
import { Icon } from '../base/Icon'
import { PromptDialog } from '../PromptDialog'
import './styles.css'

export function SpacesOverview() {
  const { language } = usePreferences()
  const { navigateTo } = useFileWorkspace()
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

  const openPin = async (space: Space, path: string) => {
    activate(space.id)
    navigate('/')
    try {
      await filesystem.listDirectory(path)
      navigateTo(path)
    } catch {
      await filesystem.openWithDefault(path).catch(() => undefined)
    }
  }

  const dropPins = (event: React.DragEvent, spaceId: string) => {
    setDropTarget(null)
    const payload = getDragPayload(event)
    if (!payload) return
    event.preventDefault()
    for (const path of payload.paths) pin({ path, name: lastSegment(path, path) }, spaceId)
  }

  return (
    <section className="spaces-overview">
      <button type="button" className="spaces-overview__dismiss" aria-label={translateText('close')} tabIndex={-1} onClick={() => setOverviewOpen(false)} />
      <header className="spaces-overview__head">
        <h2>{translateText('spaces')}</h2>
        <span>{translateText('spacesHint')}</span>
        <button type="button" className="spaces-overview__close" aria-label={translateText('close')} onClick={() => setOverviewOpen(false)}>
          <Icon name="close" size={14} />
        </button>
      </header>

      <div className="spaces-overview__columns">
        {spaces.map((space, index) => {
          const label = spaceLabel(space, index, translateText('space'))
          return (
            <article
              key={space.id}
              className={`space-column${space.id === activeId ? ' is-active' : ''}${dropTarget === space.id ? ' is-drop-target' : ''}`}
              style={{ animationDelay: `${index * 45}ms` }}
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
                <div className="space-column__icons">
                  {SPACE_ICONS.map((icon) => (
                    <button
                      type="button"
                      key={icon}
                      className="space-column__icon"
                      aria-current={icon === space.icon}
                      aria-label={icon}
                      onClick={() => {
                        updateSpace(space.id, { icon })
                        setPicking(null)
                      }}
                    >
                      <Icon name={icon} size={15} />
                    </button>
                  ))}
                </div>
              )}

              <div className="space-column__items">
                {space.pins.map((item) => (
                  <div className="space-column__item" key={item.path}>
                    <button type="button" className="nav-item" title={item.path} onClick={() => void openPin(space, item.path)}>
                      <span className="nav-icon">
                        <Icon name="folder" size={15} />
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
                  onClick={() => removeSpace(space.id)}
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
    </section>
  )
}
