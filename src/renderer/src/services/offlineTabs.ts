import { create } from 'zustand'
import { api } from './api'
import { offlineFiles } from './offlineFiles'

/** Which tabs are on this device. "kept" ones stay until the user removes them. */
export const useOfflineTabs = create<{ byId: Record<string, 'kept' | 'recent'> }>(() => ({
  byId: {}
}))

export async function refreshOfflineTabs(): Promise<void> {
  const files = await offlineFiles.list()
  useOfflineTabs.setState({
    byId: Object.fromEntries(files.map((f) => [f.id, f.pinned ? 'kept' : 'recent']))
  })
}

/** Returns an error message, or nothing when the tab is on this device. */
export async function keepOffline(id: string): Promise<string | undefined> {
  const res = await api.readFile(id)
  if (!res.success || !res.data) return res.error || 'Could not load the tab'
  try {
    await offlineFiles.store(id, res.data, true)
  } catch {
    return 'There is not enough space on this device.'
  } finally {
    await refreshOfflineTabs()
  }
  return undefined
}

export async function stopKeepingOffline(id: string): Promise<void> {
  await offlineFiles.unpin(id)
  await offlineFiles.remove(id)
  await refreshOfflineTabs()
}
