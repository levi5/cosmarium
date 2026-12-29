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
  const t = createTranslator(props.language)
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
            selectAll: t('selectAll'),
            invertSelection: t('invertSelection'),
            clearSelection: t('clearSelection'),
            compressFolder: t('compressFolder'),
            compressTo: t('compressTo')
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
