import { copyText, errorMessage, previewType } from '../../lib/format'
import { useExplorerStore } from '../../stores/explorerStore'
import { BackgroundContextMenu } from '../BackgroundContextMenu'
import { FileContextMenu } from '../FileContextMenu'
import { toolsApi } from '../FileTools/api'
import { isExtractable } from '../FileTools/formats'
import type { FileBrowserController } from './useFileBrowser'

export function BrowserMenus({ browser: b }: { browser: FileBrowserController }) {
  const {
    menu,
    backgroundMenu,
    t,
    workspace: { currentPath, refresh },
    clipboard,
    preferences,
    actions,
    inspection,
    transfers
  } = b
  const createTab = useExplorerStore((state) => state.createTab)
  const openTerminal = (path: string, asRoot = false) => {
    void toolsApi
      .openTerminal(path, asRoot)
      .catch((reason) => actions.setNotice({ title: t(asRoot ? 'openTerminalRoot' : 'openTerminal'), message: errorMessage(reason) }))
  }
  const fileAction = (action: () => void) => () => {
    action()
    b.setMenu(null)
  }
  const backgroundAction = (action: () => void) => () => {
    action()
    b.setBackgroundMenu(null)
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
            open: t('open'),
            openWith: t('openWith'),
            openInNewTab: t('openInNewTab'),
            openTerminal: t('openTerminal'),
            openTerminalRoot: t('openTerminalRoot'),
            preview: t('preview'),
            cut: t('cut'),
            copy: t('copy'),
            paste: t('paste'),
            rename: t('rename'),
            delete_: t('deletePermanently'),
            moveToTrash: t('moveToTrash'),
            copyPath: t('copyPath'),
            quickAccess: t('addQuickAccess'),
            tag: t('addTag'),
            compressTo: t('compressTo'),
            compress: t('compress'),
            extractHere: t('extractHere'),
            moreActions: t('moreActions'),
            backToMenu: t('backToMenu'),
            properties: t('properties'),
            showDetailsPane: t('showDetailsPane')
          }}
          onOpen={fileAction(() => b.open(menu.entry))}
          onOpenWith={fileAction(() => inspection.setOpenWithTarget(menu.entry))}
          onOpenInNewTab={fileAction(() => createTab(menu.entry.path))}
          onOpenTerminal={fileAction(() => openTerminal(menu.entry.path))}
          onOpenTerminalRoot={fileAction(() => openTerminal(menu.entry.path, true))}
          onPreview={fileAction(() => inspection.setPreview(menu.entry))}
          onCut={fileAction(() => b.copy('cut', menu.entry))}
          onCopy={fileAction(() => b.copy('copy', menu.entry))}
          onPaste={fileAction(() => void transfers.doPaste(menu.entry.path))}
          onRename={fileAction(() => actions.doRename(menu.entry))}
          onTrash={fileAction(() => b.requestDelete(menu.entry))}
          onDelete={fileAction(() => b.requestDelete(menu.entry, true))}
          onCopyPath={fileAction(() => void copyText(menu.entry.path))}
          onTag={fileAction(() => inspection.setTagTargets(b.targetsFor(menu.entry)))}
          onCompress={(format) => fileAction(() => b.setArchiveRequest({ mode: 'compress', entries: b.targetsFor(menu.entry), format }))()}
          onExtract={fileAction(() => b.setArchiveRequest({ mode: 'extract', entries: [menu.entry] }))}
          onQuickAccess={fileAction(() => b.organizer.addQuickAccess({ path: menu.entry.path, name: menu.entry.name, kind: menu.entry.kind }))}
          onProperties={fileAction(() => inspection.setPropertiesTarget(menu.entry))}
          detailsPane={b.detailsPane}
          onToggleDetailsPane={b.compact ? undefined : fileAction(() => b.setDetailsPane(!b.detailsPane))}
          onClose={() => b.setMenu(null)}
        />
      )}
      {backgroundMenu && (
        <BackgroundContextMenu
          anchorX={backgroundMenu.anchorX}
          anchorY={backgroundMenu.anchorY}
          canPaste={clipboard.paths.length > 0}
          showHidden={preferences.showHidden}
          view={b.view}
          detailsPane={b.detailsPane}
          canShowDetailsPane={Boolean(b.detailsEntry)}
          canCreate={!b.compact}
          labels={{
            newFolder: t('newFolder'),
            newFile: t('newFile'),
            paste: t('paste'),
            refresh: t('refresh'),
            copyCurrentPath: t('copyCurrentPath'),
            openTerminal: t('openTerminal'),
            openTerminalRoot: t('openTerminalRoot'),
            grid: t('gridView'),
            list: t('listView'),
            details: t('details'),
            compact: t('compact'),
            showHidden: t('showHidden'),
            showDetailsPane: t('showDetailsPane'),
            emptyTrash: t('emptyTrash')
          }}
          onNewFolder={backgroundAction(() => b.newEntry('folder'))}
          onNewFile={backgroundAction(() => b.newEntry('file'))}
          onPaste={backgroundAction(() => void transfers.doPaste(currentPath))}
          onRefresh={backgroundAction(() => void refresh())}
          onCopyCurrentPath={backgroundAction(() => void copyText(currentPath))}
          onOpenTerminal={backgroundAction(() => openTerminal(currentPath))}
          onOpenTerminalRoot={backgroundAction(() => openTerminal(currentPath, true))}
          onGrid={backgroundAction(() => b.setView('grid'))}
          onList={backgroundAction(() => b.setView('list'))}
          onDetails={backgroundAction(() => b.setView('details'))}
          onCompact={backgroundAction(() => b.setView('compact'))}
          onToggleHidden={backgroundAction(() => preferences.setShowHidden(!preferences.showHidden))}
          onToggleDetailsPane={backgroundAction(() => b.setDetailsPane(!b.detailsPane))}
          {...(b.isTrash && b.workspace.entries.length ? { onEmptyTrash: backgroundAction(() => actions.setEmptyTrashOpen(true)) } : {})}
          onClose={() => b.setBackgroundMenu(null)}
        />
      )}
    </>
  )
}
