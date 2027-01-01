import type { MutableFile, Storage } from 'megajs'
import type { IStoredDoc, ITabAttributes } from './types'

/** Files the app keeps for itself next to the tabs. Never shown in the library. */
export const APP_DOCS = ['settings.json', 'play_sessions.json', 'practice_data.json'] as const
export type AppDocName = (typeof APP_DOCS)[number]

export const isAppDoc = (name: string | null | undefined): name is AppDocName =>
  APP_DOCS.includes(name as AppDocName)

/** Recordings are files of their own. Their name keeps them out of the library. */
export const RECORDING_PREFIX = 'gc-recording-'

export const isHiddenFile = (name: string | null | undefined): boolean =>
  isAppDoc(name) || !!name?.startsWith(RECORDING_PREFIX)

/**
 * Fetches files added elsewhere. megajs adds another change listener on every reload, and each
 * extra one removes one more, unrelated file from the list when something is deleted. So the old
 * listener has to go first.
 */
export async function refreshStorage(storage: Storage): Promise<void> {
  const { api } = storage as unknown as { api: { removeAllListeners: (event: string) => void } }
  api.removeAllListeners('sc')
  await storage.reload(true)
}

/** Uploads a file together with its attributes and returns its id. */
export async function uploadToFolder(
  folder: MutableFile,
  name: string,
  data: Uint8Array,
  attributes: ITabAttributes = {}
): Promise<string> {
  const buffer = Buffer.from(data.buffer, data.byteOffset, data.byteLength)
  // Undefined values can't be stored, and megajs keeps the name in the same object
  const clean = JSON.parse(JSON.stringify(attributes)) as Record<string, unknown>
  const upload = folder.upload(
    { name, size: buffer.length, attributes: clean } as unknown as Parameters<
      MutableFile['upload']
    >[0],
    buffer
  )
  const file = await upload.complete
  return file.nodeId || ''
}

/**
 * Every stored copy of a document. There is normally one. Two exist if the app stopped between
 * uploading a new copy and removing the old, or if two devices saved at once: the caller merges them.
 */
export async function readDocCopies(folder: MutableFile, name: string): Promise<IStoredDoc[]> {
  const copies = (folder.children || []).filter((f) => f.name === name && f.nodeId)
  copies.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0))
  return Promise.all(
    copies.map(async (f) => {
      const bytes = await f.downloadBuffer({})
      return { id: f.nodeId as string, data: JSON.parse(new TextDecoder().decode(bytes)) }
    })
  )
}

/** Stores a document, then removes the copies it was made from. Any other copy is left alone. */
export async function writeDocCopy(
  folder: MutableFile,
  name: string,
  data: unknown,
  replaces: string[]
): Promise<string> {
  const id = await uploadToFolder(folder, name, new TextEncoder().encode(JSON.stringify(data)))
  const old = (folder.children || []).filter((f) => replaces.includes(f.nodeId as string))
  for (const file of old) {
    try {
      await file.delete(true)
    } catch (err) {
      // Harmless: the leftover is merged with the new copy next time
      console.warn(`[megaFolder] Could not remove an old copy of ${name}:`, err)
    }
  }
  return id
}

/** True when signing in again is the only way forward, as opposed to having no connection. */
export function isSessionRejected(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err)
  return /ESID|EACCESS|EBLOCKED|ENOENT|EKEY/i.test(message)
}
