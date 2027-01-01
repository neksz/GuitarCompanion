import { Storage, type MutableFile } from 'megajs'
import {
  AuthStatus,
  IGuitarTab,
  ILoginCredentials,
  ITabAttributes,
  IGlobalApi,
  ISettings,
  IStoredDoc
} from '../../../shared/types'
import { getFileType } from '../../../shared/fileType'
import {
  isHiddenFile,
  isSessionRejected,
  readDocCopies,
  refreshStorage,
  uploadToFolder,
  writeDocCopy
} from '../../../shared/megaFolder'

const errorText = (e: unknown): string => (e instanceof Error ? e.message : String(e))

interface IWindowFileSystem {
  showSaveFilePicker?: (options: {
    suggestedName?: string
    types?: Array<{ description: string; accept: Record<string, string[]> }>
  }) => Promise<{
    createWritable: () => Promise<{
      write: (data: Blob) => Promise<void>
      close: () => Promise<void>
    }>
  }>
}

export class WebMegaService implements IGlobalApi {
  private storage: Storage | null = null
  private rootFolder: MutableFile | null = null
  private restoring: Promise<AuthStatus> | null = null
  private readonly FOLDER_NAME = import.meta.env.DEV ? 'GuitarCompanionDev' : 'GuitarCompanionTabs'

  /** Signs in with the saved session, if there is one. Safe to call again after a lost connection. */
  async checkAuth(): Promise<AuthStatus> {
    if (this.storage && this.rootFolder) return 'ok'
    this.restoring ??= this.restoreSession().finally(() => (this.restoring = null))
    return this.restoring
  }

  private async restoreSession(): Promise<AuthStatus> {
    const saved = localStorage.getItem('mega_session')
    if (!saved) return 'signed-out'
    try {
      const storage = Storage.fromJSON(JSON.parse(saved))
      await storage.ready
      await refreshStorage(storage)
      this.storage = storage
      await this.ensureFolder()
      return 'ok'
    } catch (e) {
      console.error('[WebMegaService] Could not restore the session:', e)
      this.storage = null
      this.rootFolder = null
      // Keep the session when there is just no connection
      if (!isSessionRejected(e) && !(e instanceof SyntaxError)) return 'offline'
      localStorage.removeItem('mega_session')
      return 'signed-out'
    }
  }

  private async ensureFolder(): Promise<void> {
    if (!this.storage?.root) throw new Error('Storage root is not ready')
    this.rootFolder =
      this.storage.root.children?.find((f) => f.name === this.FOLDER_NAME && f.directory) ||
      (await this.storage.mkdir(this.FOLDER_NAME))
  }

  private requireFolder(): MutableFile {
    if (!this.rootFolder) throw new Error('Not connected to MEGA')
    return this.rootFolder
  }

  private requireFile(id: string): MutableFile {
    const file = this.requireFolder().children?.find((f) => f.nodeId === id)
    if (!file) throw new Error('File not found')
    return file
  }

  private async attempt<T extends object>(
    what: string,
    run: () => Promise<T>
  ): Promise<{ success: true } & T> {
    try {
      return { success: true, ...(await run()) }
    } catch (e) {
      console.error(`[WebMegaService] ${what} failed:`, e)
      return { success: false, error: errorText(e) } as unknown as { success: true } & T
    }
  }

  async login(creds: ILoginCredentials): Promise<{ success: boolean; error?: string }> {
    return new Promise((resolve) => {
      try {
        // Close any existing storage instance first
        if (this.storage) {
          console.log('[WebMegaService] Closing existing storage before retry')
          this.storage.close()
          this.storage = null
          this.rootFolder = null
        }

        const storageOpts = {
          email: creds.email,
          password: creds.password,
          keepalive: true,
          userAgent: 'GuitarCompanionWeb/1.0',
          ...(creds.mfaCode ? { secondFactorCode: creds.mfaCode.trim() } : {})
        }

        console.log('[WebMegaService] Creating new Storage instance')
        this.storage = new Storage(storageOpts)

        this.storage.ready
          .then(async () => {
            console.log('[WebMegaService] Login successful')

            // Ensure GuitarCompanionTabs folder exists
            try {
              await this.ensureFolder()
            } catch (err) {
              console.error('[WebMegaService] Failed to create/find folder', err)
              this.storage = null
              this.rootFolder = null
              resolve({ success: false, error: 'Failed to setup folder' })
              return
            }

            // Save session using toJSON() if keepLoggedIn is true
            if (creds.keepLoggedIn && this.storage) {
              console.log('[WebMegaService] Saving session data to localStorage')
              const sessionData = this.storage.toJSON()
              localStorage.setItem('mega_session', JSON.stringify(sessionData))
            }

            resolve({ success: true })
          })
          .catch((err) => {
            console.error('[WebMegaService] Mega Login Error', err)
            this.storage = null
            resolve({ success: false, error: err.message })
          })
      } catch (error: unknown) {
        console.error('[WebMegaService] Exception during login', error)
        this.storage = null
        const msg = error instanceof Error ? error.message : 'Unknown login error'
        resolve({ success: false, error: msg })
      }
    })
  }

  async logout(): Promise<void> {
    if (this.storage) {
      this.storage.close()
      this.storage = null
    }
    this.rootFolder = null
    localStorage.removeItem('mega_session')
  }

  async getFiles(): Promise<IGuitarTab[]> {
    return (this.rootFolder?.children || [])
      .filter((f) => !isHiddenFile(f.name))
      .map((f) => {
        const type = getFileType(f.name || '')
        return {
          id: f.nodeId || '',
          name: f.name || 'Unknown',
          size: f.size || 0,
          type: type === 'gp' ? 'gp5' : type,
          attributes: (f.attributes as ITabAttributes) || {},
          downloadUrl: ''
        }
      })
  }

  async uploadFile(
    file: File,
    _filePath: string,
    fileName: string,
    attributes: ITabAttributes
  ): Promise<{ success: boolean; id?: string; error?: string }> {
    return this.uploadData(fileName, new Uint8Array(await file.arrayBuffer()), attributes)
  }

  async uploadData(
    name: string,
    data: Uint8Array,
    attributes: ITabAttributes
  ): Promise<{ success: boolean; id?: string; error?: string }> {
    return this.attempt('Upload', async () => ({
      id: await uploadToFolder(this.requireFolder(), name, data, attributes)
    }))
  }

  async deleteFile(id: string): Promise<{ success: boolean; error?: string }> {
    return this.attempt('Delete', async () => {
      const file = this.requireFile(id)
      await file.delete()
      // The list also hears about this from MEGA, but only a moment later
      const siblings = this.rootFolder?.children
      const index = siblings?.indexOf(file) ?? -1
      if (index !== -1) siblings?.splice(index, 1)
      if (this.storage) delete this.storage.files[id]
      return {}
    })
  }

  async renameFile(id: string, newName: string): Promise<{ success: boolean; error?: string }> {
    return this.attempt('Rename', async () => {
      await this.requireFile(id).rename(newName)
      return {}
    })
  }

  async updateAttributes(
    id: string,
    attributes: ITabAttributes
  ): Promise<{ success: boolean; error?: string }> {
    return this.attempt('Saving details', async () => {
      await this.requireFile(id).setAttributes(attributes as unknown as JSON)
      return {}
    })
  }

  getFilePath(file?: File): string {
    if (file && 'path' in file && typeof (file as unknown as { path: string }).path === 'string') {
      return (file as unknown as { path: string }).path
    }
    return '' // Web doesn't have true filesystem paths
  }

  async readFile(
    id: string
  ): Promise<{ success: boolean; data?: Uint8Array<ArrayBuffer>; error?: string }> {
    return this.attempt('Download', async () => ({
      data: new Uint8Array(await this.requireFile(id).downloadBuffer({}))
    }))
  }

  async openExternally(id: string): Promise<{ success: boolean; error?: string }> {
    return this.attempt('Open', async () => {
      const blob = new Blob([new Uint8Array(await this.requireFile(id).downloadBuffer({}))])
      window.open(URL.createObjectURL(blob), '_blank')
      return {}
    })
  }

  async readDoc(name: string): Promise<{ success: boolean; docs?: IStoredDoc[]; error?: string }> {
    return this.attempt(`Reading ${name}`, async () => {
      const folder = this.requireFolder()
      if (this.storage) await refreshStorage(this.storage)
      return { docs: await readDocCopies(folder, name) }
    })
  }

  async writeDoc(
    name: string,
    data: unknown,
    replaces: string[]
  ): Promise<{ success: boolean; id?: string; error?: string }> {
    return this.attempt(`Saving ${name}`, async () => ({
      id: await writeDocCopy(this.requireFolder(), name, data, replaces)
    }))
  }

  async downloadFile(
    id: string,
    name: string
  ): Promise<{ success: boolean; canceled?: boolean; error?: string }> {
    try {
      console.log('[WebMegaService] downloadFile called:', { id, name })
      if (!this.rootFolder) {
        console.error('[WebMegaService] downloadFile: No rootFolder')
        return { success: false, error: 'Not logged in' }
      }

      const node = this.rootFolder.children?.find((f) => f.nodeId === id)
      if (!node) {
        console.error('[WebMegaService] downloadFile: File not found', id)
        return { success: false, error: 'File not found' }
      }

      console.log('[WebMegaService] Downloading file:', name)

      // Determine MIME type
      const ext = name.split('.').pop()?.toLowerCase()
      let mimeType = 'application/octet-stream'
      if (ext === 'pdf') mimeType = 'application/pdf'
      else if (ext === 'txt') mimeType = 'text/plain'
      else if (ext === 'gp' || ext === 'gp3' || ext === 'gp4' || ext === 'gp5' || ext === 'gpx')
        mimeType = 'application/octet-stream'

      const blob = new Blob([new Uint8Array(await node.downloadBuffer({}))], { type: mimeType })
      console.log('[WebMegaService] Blob created, size:', blob.size, 'type:', blob.type)

      // Try File System Access API first (Chrome/Edge)
      const win = window as unknown as IWindowFileSystem
      if (typeof win.showSaveFilePicker === 'function') {
        try {
          console.log('[WebMegaService] Using File System Access API')
          const handle = await win.showSaveFilePicker({
            suggestedName: name,
            types: [
              {
                description: 'File',
                accept: { [mimeType]: [`.${ext}`] }
              }
            ]
          })
          const writable = await handle.createWritable()
          await writable.write(blob)
          await writable.close()
          console.log('[WebMegaService] Download via File System Access API successful')
          return { success: true }
        } catch (err: unknown) {
          if (
            err &&
            typeof err === 'object' &&
            'name' in err &&
            (err as { name: string }).name === 'AbortError'
          ) {
            console.log('[WebMegaService] User canceled save dialog')
            return { success: false, canceled: true }
          }
          console.warn('[WebMegaService] File System Access API failed, falling back:', err)
        }
      }

      // Fallback: traditional download
      console.log('[WebMegaService] Using traditional download method')
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = name
      a.setAttribute('download', name) // Set explicitly
      a.style.display = 'none'

      document.body.appendChild(a)
      a.click()

      setTimeout(() => {
        document.body.removeChild(a)
        URL.revokeObjectURL(url)
        console.log('[WebMegaService] Cleaned up download resources')
      }, 1000)

      console.log('[WebMegaService] Download triggered successfully')
      return { success: true }
    } catch (e: unknown) {
      console.error('[WebMegaService] downloadFile error:', e)
      const msg = e instanceof Error ? e.message : 'Unknown download error'
      return { success: false, error: msg }
    }
  }

  async getSettings(): Promise<ISettings> {
    const defaults: ISettings = { defaultSortMode: 'alpha', defaultSortDirection: 'asc' }
    if (!this.rootFolder) return defaults
    try {
      const copies = await readDocCopies(this.rootFolder, 'settings.json')
      return { ...defaults, ...(copies.at(-1)?.data as Partial<ISettings> | undefined) }
    } catch (e) {
      console.error('[WebMegaService] Error loading settings:', e)
      return defaults
    }
  }

  async saveSettings(settings: ISettings): Promise<{ success: boolean; error?: string }> {
    const old = (this.rootFolder?.children || []).filter((f) => f.name === 'settings.json')
    return this.writeDoc(
      'settings.json',
      settings,
      old.map((f) => f.nodeId as string)
    )
  }
}
