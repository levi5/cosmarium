import { copyText, errorMessage, previewType } from '../../lib/format'
import { useExplorerStore } from '../../stores/explorerStore'
import { BackgroundContextMenu } from '../BackgroundContextMenu'
import { FileContextMenu } from '../FileContextMenu'
import { toolsApi } from '../FileTools/api'
import { isExtractable } from '../FileTools/formats'
import type { FileBrowserController } from './useFileBrowser'

export function BrowserMenus({ browser }: { browser: FileBrowserController }) {
  const {
    menu,
    backgroundMenu,
    translate,
    workspace: { currentPath, refresh },
    clipboard,
    preferences,
    actions,
    inspection,
    transfers
  } = browser
  const createTab = useExplorerStore((state) => state.createTab)
  const openTerminal = (path: string, asRoot = false) => {
    void toolsApi
      .openTerminal(path, asRoot)
      .catch((reason) => actions.setNotice({ title: translate(asRoot ? 'openTerminalRoot' : 'openTerminal'), message: errorMessage(reason) }))
  }
  const fileAction = (action: () => void) => () => {
    action()
    browser.setMenu(null)
  }
  const backgroundAction = (action: () => void) => () => {
    action()
    browser.setBackgroundMenu(null)
  }
  return (
    <>
      {menu && (
        <FileContextMenu
          entry={menu.entry}
          anchorX={menu.anchorX}
          anchorY={menu.anchorY}
          canPreview={Boolean(previewType(menu.entry))}
          canPaste={clipboard.paths.length > 0}
          canExtract={menu.entry.kind === 'file' && isExtractable(menu.entry.name)}
          labels={{
            open: translate('open'),
            openWith: translate('openWith'),
            openInNewTab: translate('openInNewTab'),
            openTerminal: translate('openTerminal'),
            openTerminalRoot: translate('openTerminalRoot'),
            preview: translate('preview'),
            cut: translate('cut'),
            copy: translate('copy'),
            paste: translate('paste'),
            rename: translate('rename'),
            delete_: translate('deletePermanently'),
            moveToTrash: translate('moveToTrash'),
            copyPath: translate('copyPath'),
            quickAccess: translate('addQuickAccess'),
            tag: translate('addTag'),
            compressTo: translate('compressTo'),
            compress: translate('compress'),
            extractHere: translate('extractHere'),
            moreActions: translate('moreActions'),
            backToMenu: translate('backToMenu'),
            properties: translate('properties'),
            showDetailsPane: translate('showDetailsPane')
          }}
          onOpen={fileAction(() => browser.open(menu.entry))}
          onOpenWith={fileAction(() => inspection.setOpenWithTarget(menu.entry))}
          onOpenInNewTab={fileAction(() => createTab(menu.entry.path))}
          onOpenTerminal={fileAction(() => openTerminal(menu.entry.path))}
          onOpenTerminalRoot={fileAction(() => openTerminal(menu.entry.path, true))}
          onPreview={fileAction(() => inspection.setPreview(menu.entry))}
          onCut={fileAction(() => browser.copy('cut', menu.entry))}
          onCopy={fileAction(() => browser.copy('copy', menu.entry))}
          onPaste={fileAction(() => void transfers.doPaste(menu.entry.path))}
          onRename={fileAction(() => actions.doRename(menu.entry))}
          onTrash={fileAction(() => browser.requestDelete(menu.entry))}
          onDelete={fileAction(() => browser.requestDelete(menu.entry, true))}
          onCopyPath={fileAction(() => void copyText(menu.entry.path))}
          onTag={fileAction(() => inspection.setTagTargets(browser.targetsFor(menu.entry)))}
          onCompress={(format) => fileAction(() => void browser.compress(browser.targetsFor(menu.entry), format))()}
          onExtract={fileAction(() => void browser.extract(menu.entry))}
          onQuickAccess={fileAction(() => browser.organizer.addQuickAccess({ path: menu.entry.path, name: menu.entry.name, kind: menu.entry.kind }))}
          onProperties={fileAction(() => inspection.setPropertiesTarget(menu.entry))}
          detailsPane={browser.detailsPane}
          onToggleDetailsPane={browser.compact ? undefined : fileAction(() => browser.setDetailsPane(!browser.detailsPane))}
          onClose={() => browser.setMenu(null)}
        />
      )}
      {backgroundMenu && (
        <BackgroundContextMenu
          anchorX={backgroundMenu.anchorX}
          anchorY={backgroundMenu.anchorY}
          canPaste={clipboard.paths.length > 0}
          canSelect={browser.visibleEntries.length > 0}
          hasSelection={browser.selected.length > 0}
          showHidden={preferences.showHidden}
          view={browser.view}
          detailsPane={browser.detailsPane}
          canShowDetailsPane={Boolean(browser.detailsEntry)}
          canCreate={!browser.compact}
          labels={{
            newFolder: translate('newFolder'),
            newFile: translate('newFile'),
            paste: translate('paste'),
            refresh: translate('refresh'),
            copyCurrentPath: translate('copyCurrentPath'),
            openTerminal: translate('openTerminal'),
            openTerminalRoot: translate('openTerminalRoot'),
            grid: translate('gridView'),
            list: translate('listView'),
            details: translate('details'),
            compact: translate('compact'),
            showHidden: translate('showHidden'),
            showDetailsPane: translate('showDetailsPane'),
            selectAll: translate('selectAll'),
            invertSelection: translate('invertSelection'),
            clearSelection: translate('clearSelection'),
            compressFolder: translate('compressFolder'),
            compressTo: translate('compressTo'),
            emptyTrash: translate('emptyTrash')
          }}
          onNewFolder={backgroundAction(() => browser.newEntry('folder'))}
          onNewFile={backgroundAction(() => browser.newEntry('file'))}
          onPaste={backgroundAction(() => void transfers.doPaste(currentPath))}
          onSelectAll={backgroundAction(browser.selectAll)}
          onInvertSelection={backgroundAction(browser.invertSelection)}
          onClearSelection={backgroundAction(browser.clearSelection)}
          onCompressFolder={(format) => backgroundAction(() => void browser.compressCurrentFolder(format))()}
          onRefresh={backgroundAction(() => void refresh())}
          onCopyCurrentPath={backgroundAction(() => void copyText(currentPath))}
          onOpenTerminal={backgroundAction(() => openTerminal(currentPath))}
          onOpenTerminalRoot={backgroundAction(() => openTerminal(currentPath, true))}
          onGrid={backgroundAction(() => browser.setView('grid'))}
          onList={backgroundAction(() => browser.setView('list'))}
          onDetails={backgroundAction(() => browser.setView('details'))}
          onCompact={backgroundAction(() => browser.setView('compact'))}
          onToggleHidden={backgroundAction(() => preferences.setShowHidden(!preferences.showHidden))}
          onToggleDetailsPane={backgroundAction(() => browser.setDetailsPane(!browser.detailsPane))}
          {...(browser.isTrash && browser.workspace.entries.length ? { onEmptyTrash: backgroundAction(() => actions.setEmptyTrashOpen(true)) } : {})}
          onClose={() => browser.setBackgroundMenu(null)}
        />
      )}
    </>
  )
}
