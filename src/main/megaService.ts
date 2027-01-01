import { Storage, MutableFile } from 'megajs'
import { AuthStatus, IGuitarTab, IStoredDoc, ITabAttributes, ISettings } from '../shared/types'
import { getFileType } from '../shared/fileType'
import {
  isAppDoc,
  isHiddenFile,
  isSessionRejected,
  readDocCopies,
  refreshStorage,
  uploadToFolder,
  writeDocCopy
} from '../shared/megaFolder'
import { SecureStorage } from './secureStorage'
import { app } from 'electron'
import fs from 'fs'
import { pipeline } from 'stream/promises'

class MegaService {
  private storage: Storage | null = null
  private readonly SESSION_KEY = 'mega_session'
  private readonly FOLDER_NAME = app.isPackaged ? 'GuitarCompanionTabs' : 'GuitarCompanionDev'
  private rootFolder: MutableFile | null = null
  private refreshTimer: ReturnType<typeof setTimeout> | null = null

  async init(): Promise<AuthStatus> {
    if (this.storage && this.rootFolder) return 'ok'
    const session = SecureStorage.get(this.SESSION_KEY)
    console.log('Init: Checking for stored session...', !!session)
    if (session) {
      try {
        // Attempt to restore session
        this.storage = await new Promise<Storage>((resolve, reject) => {
          try {
            // Parse the stored JSON session data
            const sessionData = JSON.parse(session)

            // Restore storage from the JSON data
            const s = Storage.fromJSON(sessionData)

            s.ready
              .then(async () => {
                console.log('Init: Session restored successfully')

                // Check if root is missing and attempt reload
                if (!s.root) {
                  console.log('Init: root is missing, attempting to reload files...')
                  try {
                    await refreshStorage(s)
                    console.log('Init: Reload successful')
                  } catch (reloadErr) {
                    console.error('Init: Reload failed', reloadErr)
                    return reject(reloadErr)
                  }
                }

                resolve(s)
              })
              .catch((err) => {
                console.error('Init: Session restore failed (s.ready)', err)
                reject(err)
              })
          } catch (e) {
            console.error('Init: Exception during restore', e)
            reject(e)
          }
        })
        await this.ensureFolder()
        return 'ok'
      } catch (e) {
        console.error('Failed to restore session', e)
        // Keep the session when there is just no connection, so the next start can use it
        this.storage = null
        if (!isSessionRejected(e)) return 'offline'
        SecureStorage.clear(this.SESSION_KEY)
      }
    }
    return 'signed-out'
  }

  async login(email: string, pass: string, keepLoggedIn: boolean, mfaCode?: string): Promise<void> {
    this.storage = await new Promise<Storage>((resolve, reject) => {
      const options = {
        email,
        password: pass,
        secondFactorCode: mfaCode,
        userAgent: 'GuitarCompanion/1.0'
      }

      try {
        const s = new Storage(options)
        s.ready
          .then(() => {
            resolve(s)
          })
          .catch(reject)
      } catch (err) {
        reject(err)
      }
    })

    if (this.storage) {
      // Save session state only if keepLoggedIn is true
      if (keepLoggedIn) {
        // s.toJSON() returns the session data required for Storage.fromJSON()
        const sessionData = this.storage.toJSON()
        SecureStorage.save(this.SESSION_KEY, JSON.stringify(sessionData))
      } else {
        console.log('Login: Session not saved (keepLoggedIn=false)')
      }

      await this.ensureFolder()
    }
  }

  async logout(): Promise<void> {
    this.storage = null
    this.rootFolder = null
    SecureStorage.clear(this.SESSION_KEY)
  }

  private async ensureFolder(): Promise<void> {
    if (!this.storage) return

    // Check if root exists
    if (!this.storage.root) {
      throw new Error('Storage root is not ready')
    }

    // Find or create folder
    const files = this.storage.root.children
    this.rootFolder = files?.find((f) => f.name === this.FOLDER_NAME && f.directory) || null

    if (!this.rootFolder) {
      this.rootFolder = await this.storage.mkdir(this.FOLDER_NAME)
    }
  }

  getFiles(): IGuitarTab[] {
    if (!this.rootFolder || !this.rootFolder.children) return []

    return this.rootFolder.children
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

  async uploadFile(filePath: string, name: string, attributes: ITabAttributes): Promise<string> {
    return this.uploadData(name, await fs.promises.readFile(filePath), attributes)
  }

  async uploadData(name: string, data: Uint8Array, attributes: ITabAttributes): Promise<string> {
    return uploadToFolder(this.requireFolder(), name, data, attributes)
  }

  private requireFolder(): MutableFile {
    if (!this.rootFolder) throw new Error('Not connected to MEGA')
    return this.rootFolder
  }

  async readFile(nodeId: string): Promise<Uint8Array> {
    const file = this.requireFolder().children?.find((f) => f.nodeId === nodeId)
    if (!file) throw new Error('File not found')
    return file.downloadBuffer({})
  }

  async readDoc(name: string): Promise<IStoredDoc[]> {
    if (!isAppDoc(name)) throw new Error('Unknown document')
    const folder = this.requireFolder()
    if (this.storage) await refreshStorage(this.storage)
    return readDocCopies(folder, name)
  }

  async writeDoc(name: string, data: unknown, replaces: string[]): Promise<string> {
    if (!isAppDoc(name)) throw new Error('Unknown document')
    return writeDocCopy(this.requireFolder(), name, data, replaces)
  }

  async downloadFile(nodeId: string, destPath: string): Promise<void> {
    if (!this.rootFolder || !this.rootFolder.children) throw new Error('No folder')

    const file = this.rootFolder.children.find((f) => f.nodeId === nodeId)
    if (!file) throw new Error('File not found')

    console.log('[MegaService] downloadFile: starting stream for', nodeId, 'to', destPath)

    const stream = file.download({})
    const writeStream = fs.createWriteStream(destPath)

    try {
      await pipeline(stream, writeStream)
      console.log('[MegaService] downloadFile: pipeline completed')
    } catch (err) {
      console.error('[MegaService] downloadFile: pipeline error', err)
      throw err
    }
  }

  async deleteFile(nodeId: string): Promise<void> {
    if (!this.rootFolder || !this.rootFolder.children) throw new Error('No folder')

    const file = this.rootFolder.children.find((f) => f.nodeId === nodeId)
    if (!file) throw new Error('File not found')

    await file.delete()

    if (this.storage) {
      console.log('Delete: Verifying removal...')
      for (let i = 0; i < 5; i++) {
        await refreshStorage(this.storage)
        const stillExists = this.rootFolder.children.some((f) => f.nodeId === nodeId)
        if (!stillExists) {
          console.log('Delete: File removed successfully')
          return
        }
        console.log(`Delete: File still exists, retrying verification (${i + 1}/5)...`)
        await new Promise((r) => setTimeout(r, 1000))
      }
    }
  }

  async renameFile(nodeId: string, newName: string): Promise<void> {
    if (!this.rootFolder || !this.rootFolder.children) throw new Error('No folder')

    const file = this.rootFolder.children.find((f) => f.nodeId === nodeId)
    if (!file) throw new Error('File not found')

    await file.rename(newName)
  }

  async updateAttributes(nodeId: string, attributes: ITabAttributes): Promise<void> {
    if (!this.rootFolder || !this.rootFolder.children) throw new Error('No folder')

    const file = this.rootFolder.children.find((f) => f.nodeId === nodeId)
    if (!file) throw new Error('File not found')

    await file.setAttributes(attributes as unknown as JSON)
    this.refreshSoon()
  }

  /** Once after the last of many changes: a refresh fetches the whole account again. */
  private refreshSoon(): void {
    if (this.refreshTimer) clearTimeout(this.refreshTimer)
    this.refreshTimer = setTimeout(() => {
      this.refreshTimer = null
      if (!this.storage) return
      refreshStorage(this.storage).catch((err) => console.error('Reload error after update:', err))
    }, 2000)
  }

  async getSettings(): Promise<ISettings> {
    const defaults: ISettings = { defaultSortMode: 'alpha' }
    if (!this.rootFolder) return defaults
    try {
      const copies = await readDocCopies(this.rootFolder, 'settings.json')
      return { ...defaults, ...(copies.at(-1)?.data as Partial<ISettings> | undefined) }
    } catch (e) {
      console.error('[MegaService] Error loading settings:', e)
      return defaults
    }
  }

  async saveSettings(settings: ISettings): Promise<void> {
    const folder = this.requireFolder()
    const old = (folder.children || []).filter((f) => f.name === 'settings.json')
    await writeDocCopy(
      folder,
      'settings.json',
      settings,
      old.map((f) => f.nodeId as string)
    )
  }
}

export const megaService = new MegaService()
