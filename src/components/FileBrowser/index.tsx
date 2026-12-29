import { TrashView } from '../TrashView'
import { BrowserBody } from './BrowserBody'
import { BrowserDialogs } from './BrowserDialogs'
import { BrowserMenus } from './BrowserMenus'
import { BrowserToolbar } from './BrowserToolbar'
import { useFileBrowser } from './useFileBrowser'
import '../FileIcon/styles.css'
import './styles.css'

export function FileBrowser({ compact = false }: { compact?: boolean }) {
  const browser = useFileBrowser(compact)
  const { translate } = browser
  if (browser.isTrash && !compact)
    return (
      <section className="file-browser">
        <TrashView
          onChanged={() => void browser.workspace.refresh()}
          labels={{
            name: translate('name'),
            origin: translate('trashOrigin'),
            deletedAt: translate('trashDeletedAt'),
            restore: translate('restore'),
            restoreTitle: translate('restoreTitle'),
            restoreMessage: translate('restoreMessage'),
            emptyTrash: translate('emptyTrash'),
            emptyTrashTitle: translate('emptyTrashTitle'),
            emptyTrashMessage: translate('emptyTrashMessage'),
            trashEmpty: translate('trashEmpty'),
            ok: translate('ok'),
            cancel: translate('cancel'),
            loading: translate('loading')
          }}
        />
      </section>
    )
  return (
    <section className={`file-browser is-drop-surface ${compact ? 'file-browser--compact' : ''}`} data-native-drop-path={browser.workspace.currentPath}>
      {browser.workspace.watchError && (
        <p role="status">
          {browser.workspace.watchError} — {translate('refresh')}
        </p>
      )}
      <BrowserToolbar browser={browser} compact={compact} />
      <BrowserBody browser={browser} compact={compact} />
      <BrowserMenus browser={browser} />
      <BrowserDialogs browser={browser} />
    </section>
  )
}
