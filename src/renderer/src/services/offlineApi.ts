import type { AuthStatus, IGlobalApi, IGuitarTab, ITabAttributes } from '../../../shared/types'
import { localDb } from './localDb'
import { offlineFiles } from './offlineFiles'
import { notifyLibraryChanged, RECONNECTED, useConnection } from './connection'

const LIBRARY_KEY = 'library'
const PATCHES_KEY = 'attribute-changes'
const RETRY_MS = 30_000

type Patches = Record<string, ITabAttributes>

const warn =
  (what: string) =>
  (err: unknown): undefined => {
    console.warn(`[offline] ${what}:`, err)
    return undefined
  }

/**
 * Adds to an api: opened tabs are kept on this device, the library can be used without a
 * connection, and changed details are sent to MEGA once it is back.
 */
export function withOffline(remote: IGlobalApi): IGlobalApi {
  let connected = false
  let retryTimer: ReturnType<typeof setInterval> | null = null
  // One at a time, or two quick changes could overwrite each other's entry
  let patchQueue: Promise<unknown> = Promise.resolve()

  const setConnected = (next: boolean): void => {
    connected = next
    useConnection.setState({ online: next })
    if (next && retryTimer) {
      clearInterval(retryTimer)
      retryTimer = null
    } else if (!next && !retryTimer) {
      retryTimer = setInterval(reconnect, RETRY_MS)
    }
  }

  const readPatches = async (): Promise<Patches> =>
    (await localDb.get<Patches>('kv', PATCHES_KEY).catch(warn('Reading changes failed'))) || {}

  const queuePatch = (id: string, attributes: ITabAttributes): Promise<unknown> => {
    patchQueue = patchQueue.then(async () => {
      const patches = await readPatches()
      patches[id] = { ...patches[id], ...attributes }
      await localDb.set('kv', PATCHES_KEY, patches)
    })
    return patchQueue
  }

  const sendPatches = async (): Promise<void> => {
    await patchQueue
    const patches = await readPatches()
    for (const [id, attributes] of Object.entries(patches)) {
      const res = await remote.updateAttributes(id, attributes)
      // A tab deleted on another device has nothing left to change
      if (res.success || /not found/i.test(res.error || '')) delete patches[id]
      else break
    }
    await localDb.set('kv', PATCHES_KEY, patches)
  }

  const reconnect = async (): Promise<void> => {
    if (connected) return
    const status = await remote.checkAuth().catch((): AuthStatus => 'offline')
    if (status !== 'ok') return
    setConnected(true)
    await sendPatches().catch(warn('Sending changes failed'))
    window.dispatchEvent(new Event(RECONNECTED))
    notifyLibraryChanged()
  }

  window.addEventListener('online', reconnect)
  window.addEventListener('offline', () => {
    if (connected) setConnected(false)
  })

  const storedLibrary = async (): Promise<IGuitarTab[]> => {
    const tabs =
      (await localDb.get<IGuitarTab[]>('kv', LIBRARY_KEY).catch(warn('Reading failed'))) || []
    const patches = await readPatches()
    return tabs.map((t) =>
      patches[t.id] ? { ...t, attributes: { ...t.attributes, ...patches[t.id] } } : t
    )
  }

  return {
    // Named one by one: the services are classes, and spreading those leaves their methods out
    uploadFile: (...args) => remote.uploadFile(...args),
    uploadData: (...args) => remote.uploadData(...args),
    renameFile: (...args) => remote.renameFile(...args),
    getFilePath: (file) => remote.getFilePath(file),
    openExternally: (...args) => remote.openExternally(...args),
    downloadFile: (...args) => remote.downloadFile(...args),
    analyzePdf: remote.analyzePdf && ((path) => remote.analyzePdf!(path)),
    savePdfFromHtml: remote.savePdfFromHtml && ((...args) => remote.savePdfFromHtml!(...args)),

    checkAuth: async () => {
      const status = await remote.checkAuth().catch((): AuthStatus => 'offline')
      if (status === 'ok') {
        setConnected(true)
        await sendPatches().catch(warn('Sending changes failed'))
      } else if (status === 'offline') {
        setConnected(false)
      }
      return status
    },

    login: async (creds) => {
      const res = await remote.login(creds)
      if (!res.success) return res
      // Another account must not see, or receive, what this one left on the device
      const account = creds.email.trim().toLowerCase()
      try {
        const previous = await localDb.get<string>('kv', 'account')
        if (previous && previous !== account) await localDb.clear()
        await localDb.set('kv', 'account', account)
      } catch (err) {
        warn('Preparing this device failed')(err)
      }
      setConnected(true)
      return res
    },

    logout: async () => {
      await remote.logout()
      try {
        // The user's audio files are nowhere else. They go when someone else signs in
        const account = await localDb.get<string>('kv', 'account')
        await localDb.clear({ keepAudio: true })
        if (account) await localDb.set('kv', 'account', account)
      } catch (err) {
        warn('Clearing this device failed')(err)
      }
    },

    getFiles: async () => {
      if (!connected) return storedLibrary()
      const tabs = await remote.getFiles()
      localDb.set('kv', LIBRARY_KEY, tabs).catch(warn('Keeping the library failed'))
      return tabs
    },

    readFile: async (id, { keep = true } = {}) => {
      // A file's content never changes: a new version gets a new id
      const stored = await offlineFiles.read(id)
      if (stored) return { success: true, data: stored }
      if (!connected) {
        return {
          success: false,
          error: "You're offline, and this tab isn't on this device yet."
        }
      }
      const res = await remote.readFile(id)
      if (keep && res.success && res.data) {
        offlineFiles.store(id, res.data).catch(warn('Keeping a tab failed'))
      }
      return res
    },

    updateAttributes: async (id, attributes) => {
      if (connected) {
        const res = await remote.updateAttributes(id, attributes)
        if (res.success || navigator.onLine) return res
      }
      await queuePatch(id, attributes)
      return { success: true }
    },

    deleteFile: async (id) => {
      if (!connected) return { success: false, error: "You're offline." }
      const res = await remote.deleteFile(id)
      if (res.success) offlineFiles.remove(id).catch(warn('Removing a tab failed'))
      return res
    },

    readDoc: async (name) =>
      connected ? remote.readDoc(name) : { success: false, error: "You're offline." },
    writeDoc: async (name, data, replaces) =>
      connected
        ? remote.writeDoc(name, data, replaces)
        : { success: false, error: "You're offline." },

    getSettings: async () => {
      if (!connected) {
        const stored = await localDb
          .get<Awaited<ReturnType<IGlobalApi['getSettings']>>>('kv', 'settings')
          .catch(warn('Reading failed'))
        return stored || { defaultSortMode: 'alpha' }
      }
      const settings = await remote.getSettings()
      localDb.set('kv', 'settings', settings).catch(warn('Keeping settings failed'))
      return settings
    },
    saveSettings: async (settings) => {
      if (!connected) return { success: false, error: "You're offline." }
      const res = await remote.saveSettings(settings)
      if (res.success) localDb.set('kv', 'settings', settings).catch(warn('Keeping failed'))
      return res
    }
  }
}
