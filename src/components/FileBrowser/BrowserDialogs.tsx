import { lazy, Suspense } from 'react'
import { ConflictDialog } from '../ConflictDialog'
import { NameCorrectionDialog } from '../ConflictDialog/NameCorrectionDialog'
import { EntryDialogs } from '../EntryDialogs'
import { InspectionDialogs } from '../EntryDialogs/InspectionDialogs'
import { Productivity } from '../Productivity'
import { TransferRehearsal } from '../Productivity/TransferRehearsal'
import { toolMessages } from '../FileTools/messages'
import type { FileBrowserController } from './useFileBrowser'

const ArchiveDialog = lazy(() => import('../FileTools/ArchiveDialog').then((module) => ({ default: module.ArchiveDialog })))

export function BrowserDialogs({ browser: b }: { browser: FileBrowserController }) {
  const { t, transfers: x } = b
  return (
    <>
      {x.nameCorrectionState && (
        <NameCorrectionDialog
          changes={x.nameCorrectionState.scan.name_changes ?? []}
          language={b.preferences.language}
          onConfirm={() => void x.confirmNameCorrection()}
          onClose={() => x.setNameCorrectionState(null)}
        />
      )}
      {b.productivityOpen && (
        <Productivity
          language={b.preferences.language}
          root={b.workspace.currentPath}
          query={b.query}
          snapshot={b.snapshotWorkspace}
          onWorkspace={b.restoreWorkspace}
          onFolder={(folder) => {
            b.workspace.navigateTo(folder.root)
            b.setQuery(folder.query)
            b.search.refresh()
            b.setSelected([])
            b.setActiveEntry(null)
          }}
          onClose={() => b.setProductivityOpen(false)}
        />
      )}
      {x.rehearsalState && (
        <TransferRehearsal plan={x.rehearsalState} language={b.preferences.language} onConfirm={x.confirmRehearsal} onClose={() => x.setRehearsalState(null)} />
      )}
      {b.archiveRequest && b.archiveRequest.entries.length > 0 && (
        <Suspense fallback={null}>
          <ArchiveDialog
            mode={b.archiveRequest.mode}
            entries={b.archiveRequest.entries}
            initialFormat={b.archiveRequest.format}
            destination={b.workspace.currentPath}
            labels={toolMessages(b.preferences.language)}
            onClose={() => b.setArchiveRequest(null)}
            onComplete={() => void b.workspace.refresh()}
          />
        </Suspense>
      )}
      <EntryDialogs actions={b.actions} language={b.preferences.language} />
      <InspectionDialogs inspection={b.inspection} language={b.preferences.language} />
      {x.conflictState && (
        <ConflictDialog
          conflicts={x.conflictState.scan.conflicts}
          fileCount={x.conflictState.scan.files}
          labels={{
            title: t('conflictTitle'),
            message: t('conflictMessage'),
            replace: t('replace'),
            skip: t('skip'),
            keepBoth: t('keepBoth'),
            applyToAll: t('applyToAll'),
            cancel: t('cancel'),
            close: t('close'),
            cont: t('cont')
          }}
          onConfirm={(resolutions) => {
            const state = x.conflictState
            if (!state) return
            x.setConflictState(null)
            void x.runTransfer(state.sources, state.dest, state.cut, resolutions, state.fixNames)
          }}
          onClose={() => x.setConflictState(null)}
        />
      )}
    </>
  )
}
