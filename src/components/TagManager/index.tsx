import { useMemo, useState } from 'react'
import { createTranslator } from '../../lib/i18n'
import { useOrganizer } from '../../lib/organizer'
import { usePreferences } from '../../lib/preferences'
import { Icon } from '../base/Icon'
import { ConfirmDialog } from '../ConfirmDialog'
import { TagDialog } from '../TagDialog'

export function TagManager() {
  const { language } = usePreferences()
  const translateText = createTranslator(language)
  const { tags, taggedPaths, createTag, updateTag, removeTag } = useOrganizer()
  const [open, setOpen] = useState(false)
  const [deleteTagId, setDeleteTagId] = useState<string | null>(null)
  const usage = useMemo(() => {
    const counts = new Map<string, number>()
    for (const ids of Object.values(taggedPaths)) {
      for (const id of new Set(ids)) counts.set(id, (counts.get(id) ?? 0) + 1)
    }
    return counts
  }, [taggedPaths])

  return (
    <>
      <button type="button" className="nav-item nav-add-section" onClick={() => setOpen(true)}>
        <span className="nav-icon">
          <Icon name="tag" size={16} />
        </span>
        <span className="nav-item__label">{translateText('manageTags')}</span>
      </button>
      {open && (
        <TagDialog
          tags={tags}
          usageOf={(tagId) => usage.get(tagId) ?? 0}
          usageTitle={(count) => (count === 0 ? translateText('tagUsageNone') : translateText('tagUsage').replace('{count}', String(count)))}
          labels={{
            create: translateText('createTag'),
            edit: translateText('editTag'),
            name: translateText('tagName'),
            cancel: translateText('cancel'),
            save: translateText('save'),
            deleteTag: translateText('deleteTag'),
            unassignTag: translateText('removeTag'),
            deleteTagConfirm: translateText('deleteTagEverywhere')
          }}
          onDeleteTag={setDeleteTagId}
          onCreate={(tag) => createTag(tag)}
          onUpdate={(tagId, tag) => updateTag(tagId, tag)}
          onClose={() => setOpen(false)}
        />
      )}
      {deleteTagId && (
        <ConfirmDialog
          title={translateText('deleteTag')}
          message={translateText('deleteTagEverywhereMessage').replace('{name}', tags.find((tag) => tag.id === deleteTagId)?.name ?? '')}
          confirmLabel={translateText('delete_')}
          cancelLabel={translateText('cancel')}
          danger
          onConfirm={() => {
            removeTag(deleteTagId)
            setDeleteTagId(null)
          }}
          onClose={() => setDeleteTagId(null)}
        />
      )}
    </>
  )
}
