import type { IStoredDoc } from '../../../shared/types'

interface Remote {
  readDoc: (name: string) => Promise<{ success: boolean; docs?: IStoredDoc[]; error?: string }>
  writeDoc: (
    name: string,
    data: unknown,
    replaces: string[]
  ) => Promise<{ success: boolean; error?: string }>
}

interface Local {
  get: () => Promise<{ items: unknown; pending: boolean } | undefined>
  set: (value: { items: unknown; pending: boolean }) => Promise<unknown>
}

interface SyncedStoreOptions<T> {
  name: string
  remote: Remote
  local: Local
  /** Reads one stored copy. Has to throw on anything it doesn't understand. */
  parse: (data: unknown) => T[]
  serialize: (items: T[]) => unknown
  /** Combines lists of entries. The order of the lists must not matter. */
  merge: (...lists: T[][]) => T[]
  saveDelayMs?: number
}

/**
 * A list of entries that lives in the user's MEGA folder and can change on several devices.
 *
 * Changes are kept on this device first. To save, the cloud copy is read again and merged, so
 * nothing another device added is lost, and a copy that can't be read is never replaced.
 */
export class SyncedStore<T> {
  private items: T[] = []
  private pending = false
  private changes = 0
  private localLoad: Promise<void> | null = null
  private synced = false
  private syncing: Promise<boolean> | null = null
  private timer: ReturnType<typeof setTimeout> | null = null
  private listeners = new Set<() => void>()

  constructor(private options: SyncedStoreOptions<T>) {}

  /** The same array until something changes, as useSyncExternalStore needs. */
  getSnapshot = (): T[] => this.items

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  get hasUnsavedChanges(): boolean {
    return this.pending
  }

  /** Just what is on this device, without waiting for the cloud. */
  async loadLocalCopy(): Promise<T[]> {
    await this.loadLocal()
    return this.items
  }

  /** Loads once. With `refresh`, also looks for changes from other devices. */
  async load(refresh = false): Promise<T[]> {
    await this.loadLocal()
    if (refresh || !this.synced) await this.sync()
    return this.items
  }

  /** Adds or replaces entries. Resolves when they are safe on this device. */
  async put(...entries: T[]): Promise<void> {
    await this.loadLocal()
    this.setItems(this.options.merge(this.items, entries))
    this.changes++
    this.pending = true
    await this.saveLocal()
    this.scheduleSync()
  }

  /** Saves unsaved changes and fetches new ones. False if the cloud couldn't be reached. */
  sync(): Promise<boolean> {
    this.syncing ??= this.runSync().finally(() => (this.syncing = null))
    return this.syncing
  }

  /** Waits until everything is in the cloud, or can't get there. */
  async flush(): Promise<boolean> {
    if (this.syncing) await this.syncing
    return this.pending ? this.sync() : true
  }

  /** Forgets everything in memory, for signing out. */
  reset(): void {
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
    this.pending = false
    this.synced = false
    this.localLoad = null
    this.setItems([])
  }

  private loadLocal(): Promise<void> {
    this.localLoad ??= (async () => {
      try {
        const saved = await this.options.local.get()
        if (!saved) return
        this.setItems(this.options.merge(this.options.parse(saved.items), this.items))
        this.pending ||= saved.pending
      } catch (err) {
        console.error(`[SyncedStore] Could not read the local copy of ${this.options.name}:`, err)
      }
    })()
    return this.localLoad
  }

  private async saveLocal(): Promise<void> {
    try {
      await this.options.local.set({
        items: this.options.serialize(this.items),
        pending: this.pending
      })
    } catch (err) {
      console.error(`[SyncedStore] Could not keep ${this.options.name} on this device:`, err)
    }
  }

  private async runSync(): Promise<boolean> {
    await this.loadLocal()
    const { name, remote, parse, serialize, merge } = this.options
    try {
      const read = await remote.readDoc(name)
      if (!read.success || !read.docs) throw new Error(read.error || 'Could not read')
      const cloud = read.docs.map((doc) => parse(doc.data))
      this.setItems(merge(this.items, ...cloud))
      this.synced = true

      if (this.pending || read.docs.length > 1) {
        const savedChanges = this.changes
        const write = await remote.writeDoc(
          name,
          serialize(this.items),
          read.docs.map((doc) => doc.id)
        )
        if (!write.success) throw new Error(write.error || 'Could not save')
        // Something may have changed during the upload
        if (savedChanges === this.changes) this.pending = false
        else this.scheduleSync()
      }
      await this.saveLocal()
      return true
    } catch (err) {
      console.warn(`[SyncedStore] ${name} is not synced, changes stay on this device:`, err)
      return false
    }
  }

  private scheduleSync(): void {
    if (this.timer) clearTimeout(this.timer)
    this.timer = setTimeout(() => {
      this.timer = null
      // A running sync may have read its data before this change
      if (this.syncing) this.syncing.then(() => this.pending && this.sync())
      else this.sync()
    }, this.options.saveDelayMs ?? 1500)
  }

  private setItems(items: T[]): void {
    this.items = items
    this.listeners.forEach((listener) => listener())
  }
}
