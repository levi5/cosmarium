import { filesystem } from '../services/tauri/filesystem'
import { pinnedApplication, useOpenWithStore } from '../stores/openWithStore'

export async function openPath(path: string): Promise<void> {
  const appId = pinnedApplication(useOpenWithStore.getState().defaults, path)
  if (!appId) {
    await filesystem.openWithDefault(path)
    return
  }
  try {
    await filesystem.openWithApplication(path, appId)
  } catch {
    await filesystem.openWithDefault(path)
  }
}
