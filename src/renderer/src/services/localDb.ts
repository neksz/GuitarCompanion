// Everything kept on this device: unsaved practice data, the library list and offline copies.

const DB_NAME = 'guitar-companion'
type StoreName = 'kv' | 'files' | 'fileInfo' | 'audio'
const STORES: StoreName[] = ['kv', 'files', 'fileInfo', 'audio']

let opening: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      for (const store of STORES) {
        if (!request.result.objectStoreNames.contains(store)) {
          request.result.createObjectStore(store)
        }
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  }).catch((err) => {
    opening = null
    throw err
  })
  return opening
}

async function run<T>(
  store: StoreName,
  mode: IDBTransactionMode,
  action: (s: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await open()
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(store, mode)
    const request = action(tx.objectStore(store))
    tx.oncomplete = () => resolve(request.result)
    tx.onabort = tx.onerror = () => reject(tx.error ?? request.error)
  })
}

export const localDb = {
  get: <T>(store: StoreName, key: string): Promise<T | undefined> =>
    run(store, 'readonly', (s) => s.get(key) as IDBRequest<T | undefined>),
  set: (store: StoreName, key: string, value: unknown): Promise<unknown> =>
    run(store, 'readwrite', (s) => s.put(value, key)),
  delete: (store: StoreName, key: string): Promise<unknown> =>
    run(store, 'readwrite', (s) => s.delete(key)),
  all: <T>(store: StoreName): Promise<T[]> =>
    run(store, 'readonly', (s) => s.getAll() as IDBRequest<T[]>),
  /** Called when signing out or changing accounts, so nothing of one ends up in the other. */
  clear: async ({ keepAudio = false } = {}): Promise<void> => {
    const stores = keepAudio ? STORES.filter((s) => s !== 'audio') : STORES
    for (const store of stores) await run(store, 'readwrite', (s) => s.clear())
  }
}
