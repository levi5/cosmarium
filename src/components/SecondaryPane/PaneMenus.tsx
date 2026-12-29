import type { ViewMode } from '../../constants/view'
import { copyText, previewType } from '../../lib/format'
import { createTranslator } from '../../lib/i18n'
import { useOrganizer } from '../../lib/organizer'
import type { Language } from '../../lib/preferences'
import { useExplorerStore } from '../../stores/explorerStore'
import type { FileEntry } from '../../types/explorer'
import { BackgroundContextMenu } from '../BackgroundContextMenu'
import type { EntryActions } from '../EntryDialogs/useEntryActions'
import type { Inspection } from '../EntryDialogs/useInspection'
import { FileContextMenu } from '../FileContextMenu'
import { toolsApi } from '../FileTools/api'
import { type ArchiveFormat, isExtractable } from '../FileTools/formats'

type Anchor = { anchorX: number; anchorY: number }
type Props = {
  menu: (Anchor & { entry: FileEntry }) | null
  backgroundMenu: Anchor | null
  onClose: () => void
  path: string
  language: Language
  view: ViewMode
  setView: (view: ViewMode) => void
  detailsPane: boolean
  canShowDetailsPane: boolean
  onToggleDetailsPane: () => void
  showHidden: boolean
  onToggleHidden: () => void
  actions: EntryActions
  inspection: Inspection
  onOpen: (entry: FileEntry) => void
  onCopy: (mode: 'copy' | 'cut', entry: FileEntry) => void
  onDelete: (entry: FileEntry) => void
  onTrash: (entry: FileEntry) => void
  targetsFor: (entry?: FileEntry) => FileEntry[]
  onCompress: (entries: FileEntry[], format: ArchiveFormat) => void
  onExtract: (entry: FileEntry) => void
  onPaste: (dest: string) => void
  canPaste: boolean
  onRefresh: () => void
  onError: (reason: unknown) => void
  canSelect: boolean
  hasSelection: boolean
  onSelectAll: () => void
  onInvertSelection: () => void
  onClearSelection: () => void
  onCompressFolder: (format: ArchiveFormat) => void
}

export function PaneMenus(props: Props) {
  const translate = createTranslator(props.language)
  const { addQuickAccess } = useOrganizer()
  const createTab = useExplorerStore((state) => state.createTab)
  const run = (action: () => void) => () => {
    props.onClose()
    action()
  }
  return (
    <>
      {props.menu && (
        <FileContextMenu
          {...props.menu}
          canPreview={Boolean(previewType(props.menu.entry))}
          canPaste={props.canPaste}
          canExtract={props.menu.entry.kind === 'file' && isExtractable(props.menu.entry.name)}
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
          onOpen={run(() => props.menu && props.onOpen(props.menu.entry))}
          onOpenWith={run(() => props.menu && props.inspection.setOpenWithTarget(props.menu.entry))}
          onOpenInNewTab={run(() => props.menu && createTab(props.menu.entry.path))}
          onOpenTerminal={run(() => {
            if (props.menu) void toolsApi.openTerminal(props.menu.entry.path).catch(props.onError)
          })}
          onOpenTerminalRoot={run(() => {
            if (props.menu) void toolsApi.openTerminal(props.menu.entry.path, true).catch(props.onError)
          })}
          onPreview={run(() => props.menu && props.inspection.setPreview(props.menu.entry))}
          onCut={run(() => props.menu && props.onCopy('cut', props.menu.entry))}
          onCopy={run(() => props.menu && props.onCopy('copy', props.menu.entry))}
          onPaste={run(() => props.menu && props.onPaste(props.menu.entry.path))}
          onRename={run(() => props.menu && props.actions.doRename(props.menu.entry))}
          onDelete={run(() => props.menu && props.onDelete(props.menu.entry))}
          onTrash={run(() => props.menu && props.onTrash(props.menu.entry))}
          onCopyPath={run(() => {
            if (props.menu) void copyText(props.menu.entry.path).catch(props.onError)
          })}
          onQuickAccess={run(() => props.menu && addQuickAccess({ path: props.menu.entry.path, name: props.menu.entry.name, kind: props.menu.entry.kind }))}
          onTag={run(() => props.menu && props.inspection.setTagTargets(props.targetsFor(props.menu.entry)))}
          onCompress={(format) => run(() => props.menu && props.onCompress(props.targetsFor(props.menu.entry), format))()}
          onExtract={run(() => props.menu && props.onExtract(props.menu.entry))}
          onProperties={run(() => props.menu && props.inspection.setPropertiesTarget(props.menu.entry))}
          detailsPane={props.detailsPane}
          onToggleDetailsPane={run(props.onToggleDetailsPane)}
          onClose={props.onClose}
        />
      )}
      {props.backgroundMenu && (
        <BackgroundContextMenu
          {...props.backgroundMenu}
          canPaste={props.canPaste}
          canSelect={props.canSelect}
          hasSelection={props.hasSelection}
          showHidden={props.showHidden}
          view={props.view}
          detailsPane={props.detailsPane}
          canShowDetailsPane={props.canShowDetailsPane}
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
            compressTo: translate('compressTo')
          }}
          onNewFolder={run(() => void props.actions.startCreate('folder'))}
          onNewFile={run(() => void props.actions.startCreate('file'))}
          onPaste={run(() => props.onPaste(props.path))}
          onSelectAll={run(props.onSelectAll)}
          onInvertSelection={run(props.onInvertSelection)}
          onClearSelection={run(props.onClearSelection)}
          onCompressFolder={(format) => run(() => props.onCompressFolder(format))()}
          onRefresh={run(props.onRefresh)}
          onCopyCurrentPath={run(() => {
            void copyText(props.path).catch(props.onError)
          })}
          onOpenTerminal={run(() => {
            void toolsApi.openTerminal(props.path).catch(props.onError)
          })}
          onOpenTerminalRoot={run(() => {
            void toolsApi.openTerminal(props.path, true).catch(props.onError)
          })}
          onGrid={run(() => props.setView('grid'))}
          onList={run(() => props.setView('list'))}
          onDetails={run(() => props.setView('details'))}
          onCompact={run(() => props.setView('compact'))}
          onToggleHidden={run(props.onToggleHidden)}
          onToggleDetailsPane={run(props.onToggleDetailsPane)}
          onClose={props.onClose}
        />
      )}
    </>
  )
}
