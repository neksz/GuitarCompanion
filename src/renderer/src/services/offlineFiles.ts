import { localDb } from './localDb'

/** Recently opened tabs stay on this device up to these limits. Chosen ones always stay. */
const MAX_RECENT = 40
const MAX_RECENT_BYTES = 300 * 1024 * 1024

export interface IOfflineFile {
  id: string
  size: number
  usedAt: number
  /** Kept until the user says otherwise. */
  pinned: boolean
}

/** Which recent files have to go, oldest first. */
export function filesToDrop(files: IOfflineFile[]): string[] {
  const recent = files.filter((f) => !f.pinned).sort((a, b) => b.usedAt - a.usedAt)
  let bytes = 0
  return recent
    .filter((file, index) => {
      bytes += file.size
      return index > 0 && (index >= MAX_RECENT || bytes > MAX_RECENT_BYTES)
    })
    .map((file) => file.id)
}

const listFiles = (): Promise<IOfflineFile[]> => localDb.all<IOfflineFile>('fileInfo')

export const offlineFiles = {
  list: async (): Promise<IOfflineFile[]> => {
    try {
      return await listFiles()
    } catch {
      return []
    }
  },

  read: async (id: string): Promise<Uint8Array<ArrayBuffer> | null> => {
    try {
      const data = await localDb.get<Uint8Array<ArrayBuffer>>('files', id)
      if (!data) return null
      const info = await localDb.get<IOfflineFile>('fileInfo', id)
      await localDb.set('fileInfo', id, {
        id,
        size: data.length,
        pinned: !!info?.pinned,
        usedAt: Date.now()
      })
      return data
    } catch (err) {
      console.warn('[offlineFiles] Could not read a stored tab:', err)
      return null
    }
  },

  store: async (id: string, data: Uint8Array, pin = false): Promise<void> => {
    const known = await localDb.get<IOfflineFile>('fileInfo', id)
    await localDb.set('files', id, data)
    await localDb.set('fileInfo', id, {
      id,
      size: data.length,
      usedAt: Date.now(),
      pinned: pin || !!known?.pinned
    })
    for (const old of filesToDrop(await listFiles())) await offlineFiles.remove(old)
  },

  unpin: async (id: string): Promise<void> => {
    const info = await localDb.get<IOfflineFile>('fileInfo', id)
    if (info) await localDb.set('fileInfo', id, { ...info, pinned: false })
  },

  remove: async (id: string): Promise<void> => {
    await localDb.delete('files', id)
    await localDb.delete('fileInfo', id)
  }
}
