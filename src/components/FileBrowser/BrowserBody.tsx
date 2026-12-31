import { useMemo } from 'react'
import { fileRows } from '../../lib/fileRows'
import { Button } from '../base/Button'
import { DetailsPane } from '../DetailsPane'
import { inlineRenameState } from '../EntryDialogs/inlineRename'
import { SecondaryPane } from '../SecondaryPane'
import { PaneToolbar } from '../SecondaryPane/PaneToolbar'
import { FileTable } from './FileTable'
import { RecentsList } from './RecentsList'
import type { FileBrowserController } from './useFileBrowser'

function browserStatus(browser: FileBrowserController) {
  if (browser.busy)
    return (
      <div className="browser-message" role="status">
        {browser.translate('loading')}
      </div>
    )
  if (!browser.failure) return null
  return (
    <div className="browser-message browser-message--error" role="alert">
      {browser.translate('error')}
      <small>{browser.failure}</small>
      <Button
        onClick={() => {
          void browser.workspace.refresh()
          browser.setQuery('')
        }}
      >
        {browser.translate('refresh')}
      </Button>
    </div>
  )
}

function emptyLabel(browser: FileBrowserController, compact: boolean) {
  if (compact) return browser.translate('noRecents')
  return browser.translate(browser.search.hasQuery ? 'noResults' : 'empty')
}

export function BrowserBody({ browser, compact }: { browser: FileBrowserController; compact: boolean }) {
  const { translate, preferences, workspace } = browser
  const activePath = browser.activeEntry?.path ?? null
  const rows = useMemo(
    () => fileRows(browser.visibleEntries, browser.selected, activePath, browser.tagsOf),
    [browser.visibleEntries, browser.selected, activePath, browser.tagsOf]
  )
  const labels = useMemo(
    () => ({
      name: translate('name'),
      modified: translate('modified'),
      accessed: translate('accessedField'),
      type: translate('type'),
      size: translate('size'),
      file: translate('file'),
      fileType: translate('fileType')
    }),
    [translate]
  )
  const status = browserStatus(browser)
  const shared = {
    rows,
    view: browser.view,
    iconSize: preferences.iconSize,
    language: preferences.language,
    activePath,
    rename: inlineRenameState(browser.actions, preferences.language),
    onSelect: browser.select,
    onSelectPaths: browser.setSelected,
    onFocusEntry: browser.setActiveEntry,
    onOpen: browser.open,
    onContextMenu: browser.openMenu,
    onBackgroundMenu: browser.openBackgroundMenu
  }
  const empty = (
    <section className="browser-message" aria-label={emptyLabel(browser, compact)} onContextMenu={browser.openBackgroundMenu}>
      {emptyLabel(browser, compact)}
    </section>
  )
  if (compact) return status ?? (rows.length ? <RecentsList {...shared} /> : empty)
  return (
    <div className={browser.split ? 'workspace-split' : 'browser-body'}>
      <div className="workspace-pane">
        {browser.split && (
          <PaneToolbar
            path={workspace.currentPath}
            language={preferences.language}
            onNavigate={workspace.navigateTo}
            onUp={() => void workspace.goUp()}
            onRefresh={() => void workspace.refresh()}
          />
        )}
        <div className="browser-body workspace-pane__content">
          {status ??
            (rows.length ? (
              <FileTable
                {...shared}
                currentPath={workspace.currentPath}
                selectedPaths={browser.selected}
                onDrop={(paths, dest, cut) => void browser.transfers.doDrop(paths, dest, cut)}
                labels={labels}
                folderLabel={translate('folder')}
                sortKey={browser.sortKey}
                sortDirection={browser.sortDirection}
                onSortColumn={(key, direction) => {
                  browser.setSortKey(key)
                  browser.setSortDirection(direction)
                }}
                showSize={preferences.showSize}
                folderSizes={browser.folderSizes}
                onUnassign={(entry, tagId) => browser.organizer.unassignTag(entry.path, tagId)}
              />
            ) : (
              empty
            ))}
          {browser.detailsPane && browser.detailsEntry && (
            <DetailsPane
              entry={browser.detailsEntry}
              folderSizes={browser.folderSizes}
              tags={browser.tagsOf(browser.detailsEntry.path)}
              language={preferences.language}
              folderLabel={translate('folder')}
              fileLabel={translate('file')}
              fileTypeLabel={translate('fileType')}
              onUnassign={(entry, tagId) => browser.organizer.unassignTag(entry.path, tagId)}
              onClose={() => browser.setDetailsPane(false)}
            />
          )}
        </div>
      </div>
      {browser.split && (
        <SecondaryPane
          key={browser.paneRevision}
          view={browser.view}
          sortKey={browser.sortKey}
          sortDirection={browser.sortDirection}
          initialPath={browser.secondaryPath || workspace.currentPath}
          onPathChange={browser.setSecondaryPath}
          primaryPath={workspace.currentPath}
          primarySources={browser.targetsFor().map((entry) => entry.path)}
          onChanged={() => void workspace.refresh()}
          onTransfer={browser.transfers.doDrop}
        />
      )}
    </div>
  )
}
