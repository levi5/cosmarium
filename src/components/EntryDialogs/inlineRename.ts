import { createTranslator } from '../../lib/i18n'
import type { Language } from '../../lib/preferences'
import type { InlineRenameState } from '../FileBrowser/InlineRename'
import type { EntryActions } from './useEntryActions'

export function inlineRenameState(actions: EntryActions, language: Language): InlineRenameState | undefined {
  const target = actions.renameTarget
  if (!target) return undefined
  const t = createTranslator(language)
  return {
    path: target.path,
    value: actions.renameDraft,
    busy: actions.deleting,
    error: actions.renameError,
    labels: { field: t('nameField'), invalid: t('nameInvalidChars'), duplicate: t('nameAlreadyExists') },
    onChange: actions.editRename,
    onSubmit: (name) => void actions.handleRename(name),
    onCancel: actions.cancelRename
  }
}
