import { ConflictDialog } from '../ConflictDialog'
import { NameCorrectionDialog } from '../ConflictDialog/NameCorrectionDialog'
import { EntryDialogs } from '../EntryDialogs'
import { InspectionDialogs } from '../EntryDialogs/InspectionDialogs'
import { Productivity } from '../Productivity'
import { TransferRehearsal } from '../Productivity/TransferRehearsal'
import type { FileBrowserController } from './useFileBrowser'

export function BrowserDialogs({ browser }: { browser: FileBrowserController }) {
  const { translate, transfers } = browser
  return (
    <>
      {transfers.nameCorrectionState && (
        <NameCorrectionDialog
          changes={transfers.nameCorrectionState.scan.name_changes ?? []}
          language={browser.preferences.language}
          onConfirm={() => void transfers.confirmNameCorrection()}
          onClose={() => transfers.setNameCorrectionState(null)}
        />
      )}
      {browser.productivityOpen && (
        <Productivity
          language={browser.preferences.language}
          root={browser.workspace.currentPath}
          query={browser.query}
          snapshot={browser.snapshotWorkspace}
          onWorkspace={browser.restoreWorkspace}
          onFolder={(folder) => {
            browser.workspace.navigateTo(folder.root)
            browser.setQuery(folder.query)
            browser.search.refresh()
            browser.setSelected([])
            browser.setActiveEntry(null)
          }}
          onClose={() => browser.setProductivityOpen(false)}
        />
      )}
      {transfers.rehearsalState && (
        <TransferRehearsal
          plan={transfers.rehearsalState}
          language={browser.preferences.language}
          onConfirm={transfers.confirmRehearsal}
          onClose={() => transfers.setRehearsalState(null)}
        />
      )}
      <EntryDialogs actions={browser.actions} language={browser.preferences.language} />
      <InspectionDialogs inspection={browser.inspection} language={browser.preferences.language} />
      {transfers.conflictState && (
        <ConflictDialog
          conflicts={transfers.conflictState.scan.conflicts}
          fileCount={transfers.conflictState.scan.files}
          labels={{
            title: translate('conflictTitle'),
            message: translate('conflictMessage'),
            replace: translate('replace'),
            skip: translate('skip'),
            keepBoth: translate('keepBoth'),
            applyToAll: translate('applyToAll'),
            cancel: translate('cancel'),
            close: translate('close'),
            cont: translate('cont')
          }}
          onConfirm={(resolutions) => {
            const state = transfers.conflictState
            if (!state) return
            transfers.setConflictState(null)
            void transfers.runTransfer(state.sources, state.dest, state.cut, resolutions, state.fixNames)
          }}
          onClose={() => transfers.setConflictState(null)}
        />
      )}
    </>
  )
}
