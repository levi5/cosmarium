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

export function InspectionDialogs({ inspection, language }: { inspection: Inspection; language: Language }) {
  const translate = createTranslator(language)
  const { tags, taggedPaths, createTag, updateTag, assignTagToPaths, unassignTagFromPaths, removeTag } = useOrganizer()
  const previewKind = inspection.preview ? previewType(inspection.preview) : null
  const tagTargets = inspection.tagTargets
  const deleteTagId = inspection.deleteTagId
  const targetPaths = tagTargets.map((entry) => entry.path)
  const assignmentOf = (tagId: string): TagAssignment => {
    const matches = targetPaths.filter((path) => (taggedPaths[path] ?? []).includes(tagId)).length
    return matches === 0 ? 'none' : matches === targetPaths.length ? 'all' : 'some'
  }
  const closeTags = () => inspection.setTagTargets([])
  return (
    <>
      {inspection.openWithTarget && <OpenWithDialog entry={inspection.openWithTarget} language={language} onClose={() => inspection.setOpenWithTarget(null)} />}
      {inspection.propertiesTarget && (
        <PropertiesDialog
          entry={inspection.propertiesTarget}
          folderLabel={translate('folder')}
          language={language}
          labels={{
            title: translate('propertiesTitle'),
            name: translate('nameField'),
            type: translate('typeField'),
            location: translate('locationField'),
            size: translate('sizeField'),
            contains: translate('contains'),
            files: translate('filesCount'),
            folders: translate('foldersCount'),
            modified: translate('modifiedField'),
            calculating: translate('sizeUnknown'),
            truncated: translate('sizeTruncated'),
            ok: translate('ok'),
            cancel: translate('cancel')
          }}
          onClose={() => inspection.setPropertiesTarget(null)}
        />
      )}
      {tagTargets.length > 0 && (
        <TagDialog
          tags={tags}
          targetSummary={tagTargets.length > 1 ? translate('statusSelectedMany').replace('{count}', String(tagTargets.length)) : tagTargets[0].name}
          assignmentOf={assignmentOf}
          labels={{
            create: translate('createTag'),
            edit: translate('editTag'),
            name: translate('tagName'),
            cancel: translate('cancel'),
            save: translate('save'),
            deleteTag: translate('deleteTag'),
            unassignTag: translate('removeTag'),
            deleteTagConfirm: translate('deleteTagEverywhere')
          }}
          onClose={closeTags}
          onAssign={(tagId) => {
            assignTagToPaths(targetPaths, tagId)
            if (targetPaths.length === 1) closeTags()
          }}
          onUnassign={(tagId) => unassignTagFromPaths(targetPaths, tagId)}
          onDeleteTag={inspection.setDeleteTagId}
          onUpdate={(tagId, tag) => updateTag(tagId, tag)}
          onCreate={(tag) => {
            const created = createTag(tag)
            assignTagToPaths(targetPaths, created.id)
            if (targetPaths.length === 1) closeTags()
          }}
        />
      )}
      {inspection.deleteTagId && (
        <ConfirmDialog
          title={translate('deleteTag')}
          message={translate('deleteTagEverywhereMessage').replace('{name}', tags.find((tag) => tag.id === inspection.deleteTagId)?.name ?? '')}
          confirmLabel={translate('delete_')}
          cancelLabel={translate('cancel')}
          danger
          onConfirm={() => {
            if (deleteTagId) removeTag(deleteTagId)
            inspection.setDeleteTagId(null)
          }}
          onClose={() => inspection.setDeleteTagId(null)}
        />
      )}
      {inspection.preview && previewKind && (
        <PreviewPane
          entry={inspection.preview}
          type={previewKind}
          language={language}
          title={
            previewKind === 'audio'
              ? 'Audio'
              : previewKind === 'pdf'
                ? 'PDF'
                : translate(previewKind === 'image' ? 'imagePreview' : previewKind === 'video' ? 'videoPreview' : 'textPreview')
          }
          labels={{
            image: translate('imagePreview'),
            video: translate('videoPreview'),
            text: translate('textPreview'),
            loading: translate('loading'),
            binary: translate('notTextPreview'),
            truncated: translate('truncatedPreview'),
            size: translate('size'),
            close: translate('close')
          }}
          onClose={() => inspection.setPreview(null)}
        />
      )}
    </>
  )
}
