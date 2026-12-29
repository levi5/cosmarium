import { ConfirmDialog } from '../../components/ConfirmDialog'
import { PreviewPane } from '../../components/PreviewPane'
import { PropertiesDialog } from '../../components/PropertiesDialog'
import { type TagAssignment, TagDialog } from '../../components/TagDialog'
import { previewType } from '../../lib/format'
import { createTranslator } from '../../lib/i18n'
import { useOrganizer } from '../../lib/organizer'
import type { Language } from '../../lib/preferences'
import { OpenWithDialog } from '../OpenWithDialog'
import type { Inspection } from './useInspection'

export function InspectionDialogs({ inspection: i, language }: { inspection: Inspection; language: Language }) {
  const t = createTranslator(language)
  const { tags, taggedPaths, createTag, updateTag, assignTagToPaths, unassignTagFromPaths, removeTag } = useOrganizer()
  const previewKind = i.preview ? previewType(i.preview) : null
  const tagTargets = i.tagTargets
  const deleteTagId = i.deleteTagId
  const targetPaths = tagTargets.map((entry) => entry.path)
  const assignmentOf = (tagId: string): TagAssignment => {
    const matches = targetPaths.filter((path) => (taggedPaths[path] ?? []).includes(tagId)).length
    return matches === 0 ? 'none' : matches === targetPaths.length ? 'all' : 'some'
  }
  const closeTags = () => i.setTagTargets([])
  return (
    <>
      {i.openWithTarget && <OpenWithDialog entry={i.openWithTarget} language={language} onClose={() => i.setOpenWithTarget(null)} />}
      {i.propertiesTarget && (
        <PropertiesDialog
          entry={i.propertiesTarget}
          folderLabel={t('folder')}
          language={language}
          labels={{
            title: t('propertiesTitle'),
            name: t('nameField'),
            type: t('typeField'),
            location: t('locationField'),
            size: t('sizeField'),
            contains: t('contains'),
            files: t('filesCount'),
            folders: t('foldersCount'),
            modified: t('modifiedField'),
            calculating: t('sizeUnknown'),
            truncated: t('sizeTruncated'),
            ok: t('ok'),
            cancel: t('cancel')
          }}
          onClose={() => i.setPropertiesTarget(null)}
        />
      )}
      {tagTargets.length > 0 && (
        <TagDialog
          tags={tags}
          targetSummary={tagTargets.length > 1 ? t('statusSelectedMany').replace('{count}', String(tagTargets.length)) : tagTargets[0].name}
          assignmentOf={assignmentOf}
          labels={{
            create: t('createTag'),
            edit: t('editTag'),
            name: t('tagName'),
            cancel: t('cancel'),
            save: t('save'),
            deleteTag: t('deleteTag'),
            unassignTag: t('removeTag'),
            deleteTagConfirm: t('deleteTagEverywhere')
          }}
          onClose={closeTags}
          onAssign={(tagId) => {
            assignTagToPaths(targetPaths, tagId)
            if (targetPaths.length === 1) closeTags()
          }}
          onUnassign={(tagId) => unassignTagFromPaths(targetPaths, tagId)}
          onDeleteTag={i.setDeleteTagId}
          onUpdate={(tagId, tag) => updateTag(tagId, tag)}
          onCreate={(tag) => {
            const created = createTag(tag)
            assignTagToPaths(targetPaths, created.id)
            if (targetPaths.length === 1) closeTags()
          }}
        />
      )}
      {i.deleteTagId && (
        <ConfirmDialog
          title={t('deleteTag')}
          message={t('deleteTagEverywhereMessage').replace('{name}', tags.find((tag) => tag.id === i.deleteTagId)?.name ?? '')}
          confirmLabel={t('delete_')}
          cancelLabel={t('cancel')}
          danger
          onConfirm={() => {
            if (deleteTagId) removeTag(deleteTagId)
            i.setDeleteTagId(null)
          }}
          onClose={() => i.setDeleteTagId(null)}
        />
      )}
      {i.preview && previewKind && (
        <PreviewPane
          entry={i.preview}
          type={previewKind}
          language={language}
          title={
            previewKind === 'audio'
              ? 'Audio'
              : previewKind === 'pdf'
                ? 'PDF'
                : t(previewKind === 'image' ? 'imagePreview' : previewKind === 'video' ? 'videoPreview' : 'textPreview')
          }
          labels={{
            image: t('imagePreview'),
            video: t('videoPreview'),
            text: t('textPreview'),
            loading: t('loading'),
            binary: t('notTextPreview'),
            truncated: t('truncatedPreview'),
            size: t('size'),
            close: t('close')
          }}
          onClose={() => i.setPreview(null)}
        />
      )}
    </>
  )
}
