import { ConfirmDialog } from '../../components/ConfirmDialog'
import { createTranslator } from '../../lib/i18n'
import type { Language } from '../../lib/preferences'
import type { EntryActions } from './useEntryActions'

export function EntryDialogs({ actions: a, language }: { actions: EntryActions; language: Language }) {
  const t = createTranslator(language)
  return (
    <>
      {a.deleteTargets && (
        <ConfirmDialog
          title={t('moveToTrash')}
          message={t('deleteMessage').replace('{count}', String(a.deleteTargets.length))}
          confirmLabel={t('moveToTrash')}
          cancelLabel={t('cancel')}
          danger
          onConfirm={() => void a.handleDelete()}
          onClose={() => a.setDeleteTargets(null)}
        />
      )}
      {a.permanentDeleteTargets && (
        <ConfirmDialog
          title={t('deletePermanently')}
          message={t('permanentDeleteMessage').replace('{count}', String(a.permanentDeleteTargets.length))}
          confirmLabel={t('deletePermanently')}
          cancelLabel={t('cancel')}
          danger
          onConfirm={() => void a.handleDelete(true)}
          onClose={() => a.setPermanentDeleteTargets(null)}
        />
      )}
      {a.emptyTrashOpen && (
        <ConfirmDialog
          title={t('emptyTrashTitle')}
          message={t('emptyTrashMessage').replace('{count}', String(a.entryCount))}
          confirmLabel={t('emptyTrash')}
          cancelLabel={t('cancel')}
          danger
          onConfirm={() => void a.handleEmptyTrash()}
          onClose={() => a.setEmptyTrashOpen(false)}
        />
      )}
      {a.notice && (
        <ConfirmDialog
          title={a.notice.title}
          message={a.notice.message}
          confirmLabel={t('ok')}
          cancelLabel={t('cancel')}
          hideCancel
          onConfirm={() => a.setNotice(null)}
          onClose={() => a.setNotice(null)}
        />
      )}
    </>
  )
}
