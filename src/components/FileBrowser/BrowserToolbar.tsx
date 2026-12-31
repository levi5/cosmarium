import { useProductivityStore } from '../../stores/productivityStore'
import { Icon } from '../base/Icon'
import { IconButton } from '../base/IconButton'
import { FileTools } from '../FileTools'
import { toolMessages } from '../FileTools/messages'
import { productivityMessages } from '../Productivity/messages'
import { SavedSearches } from '../SavedSearches'
import { ExplorerToolbar } from './ExplorerToolbar'
import type { FileBrowserController } from './useFileBrowser'

export function BrowserToolbar({ browser, compact }: { browser: FileBrowserController; compact: boolean }) {
  const { translate, preferences, workspace, actions } = browser
  const rehearsal = useProductivityStore((state) => state.rehearsal)
  if (compact)
    return (
      <div className="browser-heading browser-heading--compact">
        <div className="browser-recent-title">
          <Icon name="chevron" size={13} />
          <span>{translate('recents')}</span>
        </div>
        <div className="browser-controls">
          <button
            type="button"
            className="browser-icon"
            onClick={browser.recents.clear}
            disabled={!browser.recents.entries.length}
            aria-label={translate('clearRecents')}
            title={translate('clearRecents')}
          >
            <Icon name="trash" size={15} />
          </button>
          <button
            type="button"
            className="browser-icon"
            onClick={() => {
              browser.setRecentsToken((token) => token + 1)
              void workspace.refresh()
            }}
            aria-label={translate('refresh')}
          >
            <Icon name="refresh" size={16} />
          </button>
          <div className="view-switch" role="toolbar" aria-label={translate('view')}>
            {(['list', 'grid'] as const).map((mode) => (
              <IconButton
                key={mode}
                className={browser.view === mode ? 'is-active' : ''}
                onClick={() => browser.setView(mode)}
                label={translate(mode)}
                icon={mode}
                aria-pressed={browser.view === mode}
              />
            ))}
          </div>
        </div>
      </div>
    )
  return (
    <ExplorerToolbar
      tools={
        <>
          <button
            type="button"
            className="explorer-toolbar__icon"
            title={productivityMessages(preferences.language).title}
            aria-label={productivityMessages(preferences.language).title}
            aria-haspopup="dialog"
            onClick={() => browser.setProductivityOpen(true)}
          >
            <Icon name={rehearsal ? 'eye' : 'grid'} size={16} />
          </button>
          <FileTools
            entries={browser.targetsFor()}
            path={workspace.currentPath}
            language={preferences.language}
            split={browser.split}
            onSplit={() => browser.setSplit(!browser.split)}
            onChanged={() => void workspace.refresh()}
            onRenamed={(renamed) => {
              const originals = browser.targetsFor()
              renamed.forEach((entry, index) => {
                browser.organizer.relocateEntry(originals[index].path, entry.path)
                workspace.replaceEntry(originals[index].path, entry)
              })
              browser.setSelected([])
              browser.setActiveEntry(null)
              void workspace.refresh()
            }}
          />
          <SavedSearches
            query={browser.query}
            root={workspace.currentPath}
            language={preferences.language}
            onSelect={(search) => {
              workspace.navigateTo(search.root)
              browser.setQuery(search.query)
              browser.search.refresh()
            }}
          />
        </>
      }
      view={browser.view}
      iconSize={preferences.iconSize}
      showSize={preferences.showSize}
      canPaste={browser.clipboard.paths.length > 0}
      canModify={(browser.selected.length > 0 || Boolean(browser.activeEntry)) && !actions.deleting}
      sortKey={browser.sortKey}
      sortDirection={browser.sortDirection}
      foldersFirst={preferences.foldersFirst}
      query={browser.query}
      searching={browser.search.searching}
      searchInputRef={browser.searchRef}
      labels={{
        view: translate('view'),
        sort: translate('sort'),
        byName: translate('byName'),
        byModified: translate('byModified'),
        byCreated: translate('byCreated'),
        byAccessed: translate('byAccessed'),
        byType: translate('byType'),
        bySize: translate('bySize'),
        ascending: translate('ascending'),
        descending: translate('descending'),
        foldersFirst: translate('foldersFirst'),
        searchPlaceholder: translate('searchPlaceholder'),
        searchHint: toolMessages(preferences.language).searchHelp,
        clearSearch: translate('clearSearch'),
        iconSize: translate('iconSize'),
        iconSmall: translate('iconSmall'),
        iconMedium: translate('iconMedium'),
        iconLarge: translate('iconLarge'),
        showSize: translate('showSize'),
        newFolder: translate('newFolder'),
        cut: translate('cut'),
        copy: translate('copy'),
        paste: translate('paste'),
        delete_: translate('deletePermanently'),
        moveToTrash: translate('moveToTrash'),
        emptyTrash: translate('emptyTrash'),
        refresh: translate('refresh'),
        list: translate('list'),
        grid: translate('grid'),
        details: translate('details'),
        compact: translate('compact')
      }}
      onToggleView={browser.setView}
      onIconSize={preferences.setIconSize}
      onShowSize={preferences.setShowSize}
      onSort={browser.setSortKey}
      onSortDirection={browser.setSortDirection}
      onFoldersFirst={preferences.setFoldersFirst}
      onQuery={browser.setQuery}
      onNewFolder={() => browser.newEntry('folder')}
      onCut={() => browser.copy('cut')}
      onCopy={() => browser.copy('copy')}
      onPaste={() => void browser.transfers.doPaste(workspace.currentPath)}
      onTrash={() => browser.requestDelete()}
      onDelete={() => browser.requestDelete(undefined, true)}
      canEmptyTrash={browser.isTrash && workspace.entries.length > 0}
      onEmptyTrash={() => actions.setEmptyTrashOpen(true)}
      onRefresh={() => void workspace.refresh()}
    />
  )
}
