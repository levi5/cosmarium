import { ConfirmDialog } from '../../components/ConfirmDialog'
import { createTranslator } from '../../lib/i18n'
import type { Language } from '../../lib/preferences'
import type { EntryActions } from './useEntryActions'

export function EntryDialogs({ actions, language }: { actions: EntryActions; language: Language }) {
  const translate = createTranslator(language)
  return (
    <>
      {actions.deleteTargets && (
        <ConfirmDialog
          title={translate('moveToTrash')}
          message={translate('deleteMessage').replace('{count}', String(actions.deleteTargets.length))}
          confirmLabel={translate('moveToTrash')}
          cancelLabel={translate('cancel')}
          danger
          onConfirm={() => void actions.handleDelete()}
          onClose={() => actions.setDeleteTargets(null)}
        />
      )}
      {actions.permanentDeleteTargets && (
        <ConfirmDialog
          title={translate('deletePermanently')}
          message={translate('permanentDeleteMessage').replace('{count}', String(actions.permanentDeleteTargets.length))}
          confirmLabel={translate('deletePermanently')}
          cancelLabel={translate('cancel')}
          danger
          onConfirm={() => void actions.handleDelete(true)}
          onClose={() => actions.setPermanentDeleteTargets(null)}
        />
      )}
      {actions.emptyTrashOpen && (
        <ConfirmDialog
          title={translate('emptyTrashTitle')}
          message={translate('emptyTrashMessage').replace('{count}', String(actions.entryCount))}
          confirmLabel={translate('emptyTrash')}
          cancelLabel={translate('cancel')}
          danger
          onConfirm={() => void actions.handleEmptyTrash()}
          onClose={() => actions.setEmptyTrashOpen(false)}
        />
      )}
      {actions.notice && (
        <ConfirmDialog
          title={actions.notice.title}
          message={actions.notice.message}
          confirmLabel={translate('ok')}
          cancelLabel={translate('cancel')}
          hideCancel
          onConfirm={() => actions.setNotice(null)}
          onClose={() => actions.setNotice(null)}
        />
      )}
    </>
  )
}
