import { strFromU8, strToU8, unzipSync, Zip, ZipPassThrough } from 'fflate'
import {
  BACKUP_INFO,
  isTake,
  matchTabs,
  parseBackup,
  recordsToImport,
  sessionsToImport,
  type IBackup,
  type IBackupTab
} from '../../../shared/backup'
import { RECORDING_PREFIX } from '../../../shared/megaFolder'
import { localDay } from '../../../shared/planning'
import { api } from './api'
import { notifyLibraryChanged } from './connection'
import { playSessionService } from './PlaySessionService'
import { practiceStore } from './practiceStore'

const DEVICE_KEYS = [
  'guitar_companion_metronome_config',
  'gc_tool_tuning',
  'gc_idle_minutes',
  'gc_ear_training'
]

export type Progress = (text: string, done: number, total: number) => void

/** Names that are safe inside any zip program. */
const safeName = (name: string): string => name.replace(/[\\/:*?"<>|]/g, '_')

/** Everything in one zip file. Lists what could not be read instead of leaving it out silently. */
export async function createBackup(
  onProgress: Progress
): Promise<{ blob: Blob; fileName: string; failed: string[] }> {
  const parts: BlobPart[] = []
  const zip = new Zip((err, chunk) => {
    if (err) throw err
    parts.push(chunk as Uint8Array<ArrayBuffer>)
  })
  const addFile = (path: string, data: Uint8Array): void => {
    // Tabs and recordings are compressed already
    const entry = new ZipPassThrough(path)
    zip.add(entry)
    entry.push(data, true)
  }

  const [library, sessions, records, settings] = await Promise.all([
    api.getFiles(),
    playSessionService.getSessions(true),
    practiceStore.load(true),
    api.getSettings()
  ])
  const takes = records.filter(isTake)
  const total = library.length + takes.length
  const failed: string[] = []
  const backup: IBackup = {
    app: 'guitar-companion',
    version: 1,
    exportedAt: new Date().toISOString(),
    tabs: [],
    recordings: [],
    sessions,
    records: records.filter((r) => !r.deleted),
    settings,
    device: Object.fromEntries(
      DEVICE_KEYS.flatMap((key) => {
        const value = localStorage.getItem(key)
        return value === null ? [] : [[key, value]]
      })
    )
  }

  for (const [index, tab] of library.entries()) {
    onProgress(tab.name, index, total)
    const res = await api.readFile(tab.id, { keep: false })
    if (!res.success || !res.data) {
      failed.push(tab.name)
      continue
    }
    const path = `tabs/${String(index + 1).padStart(4, '0')} ${safeName(tab.name)}`
    addFile(path, res.data)
    backup.tabs.push({ id: tab.id, name: tab.name, path, attributes: tab.attributes })
  }
  for (const [index, take] of takes.entries()) {
    onProgress(take.name, library.length + index, total)
    const res = await api.readFile(take.audioId, { keep: false })
    if (!res.success || !res.data) {
      failed.push(take.name)
      continue
    }
    const path = `recordings/${take.id}`
    addFile(path, res.data)
    backup.recordings.push({ audioId: take.audioId, path })
  }

  addFile(BACKUP_INFO, strToU8(JSON.stringify(backup, null, 1)))
  zip.end()
  return {
    blob: new Blob(parts, { type: 'application/zip' }),
    fileName: `Guitar Companion ${localDay(new Date())}.zip`,
    failed
  }
}

export function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export interface IOpenBackup {
  backup: IBackup
  read: (path: string) => Uint8Array<ArrayBuffer> | null
  /** Tabs of the backup that are in the library already, and their id there. */
  known: Map<string, string>
  missing: IBackupTab[]
}

export async function openBackup(file: File): Promise<IOpenBackup> {
  const zip = new Uint8Array(await file.arrayBuffer())
  const read = (path: string): Uint8Array<ArrayBuffer> | null =>
    (unzipSync(zip, { filter: (f) => f.name === path })[path] as Uint8Array<ArrayBuffer>) ?? null
  let info: unknown
  try {
    const data = read(BACKUP_INFO)
    info = data && JSON.parse(strFromU8(data))
  } catch {
    throw new Error('This file is not a backup, or it is damaged.')
  }
  const backup = parseBackup(info)
  return { backup, read, ...matchTabs(backup.tabs, await api.getFiles()) }
}

export interface ImportOptions {
  /** What to do with tabs that are in the library already. */
  existing: 'keep' | 'replace' | 'copy'
  settings: boolean
}

export interface IImportResult {
  added: number
  updated: number
  failed: string[]
}

/** Can be run again with the same file, for example after the connection was lost halfway. */
export async function importBackup(
  { backup, read, known, missing }: IOpenBackup,
  options: ImportOptions,
  onProgress: Progress
): Promise<IImportResult> {
  // Read first: without it, what is already there could not be told from what is missing
  if (!(await playSessionService.store.sync()) || !(await practiceStore.sync())) {
    throw new Error('MEGA could not be reached. Nothing was changed.')
  }
  const ids = new Map(known)
  const result: IImportResult = { added: 0, updated: 0, failed: [] }
  const copies = options.existing === 'copy' ? backup.tabs.filter((t) => known.has(t.id)) : []
  const uploads = [...missing, ...copies]
  const mine = practiceStore.getSnapshot()
  const myAudio = new Set(mine.filter(isTake).map((t) => t.audioId))
  const recordings = backup.recordings.filter((r) => !myAudio.has(r.audioId))
  const total = uploads.length + recordings.length

  for (const [index, tab] of uploads.entries()) {
    onProgress(tab.name, index, total)
    const data = read(tab.path)
    const res = data
      ? await api.uploadData(tab.name, data, tab.attributes)
      : { success: false as const, id: undefined }
    if (!res.success || !res.id) {
      result.failed.push(tab.name)
      continue
    }
    result.added++
    // History stays with the tab that was there before, not with the copy
    if (!ids.has(tab.id)) ids.set(tab.id, res.id)
  }

  if (options.existing === 'replace') {
    for (const tab of backup.tabs) {
      const id = known.get(tab.id)
      if (!id) continue
      const res = await api.updateAttributes(id, tab.attributes)
      if (res.success) result.updated++
      else result.failed.push(tab.name)
    }
  }

  const audioIds = new Map([...myAudio].map((id) => [id, id]))
  for (const [index, recording] of recordings.entries()) {
    onProgress('Recordings', uploads.length + index, total)
    const data = read(recording.path)
    const name = `${RECORDING_PREFIX}${recording.path.split('/').pop()}`
    const res = data && (await api.uploadData(name, data, {}))
    if (res && res.success && res.id) audioIds.set(recording.audioId, res.id)
    else result.failed.push('A recording')
  }

  onProgress('Practice data', total, total)
  await playSessionService.store.put(
    ...sessionsToImport(backup.sessions, ids, playSessionService.store.getSnapshot())
  )
  await practiceStore.put(
    ...recordsToImport(
      backup.records,
      ids,
      audioIds,
      practiceStore.getSnapshot(),
      options.existing === 'replace' ? 'backup' : 'mine',
      Date.now()
    )
  )
  await Promise.all([playSessionService.store.flush(), practiceStore.flush()])

  if (options.settings) {
    await api.saveSettings(backup.settings)
    for (const key of DEVICE_KEYS) {
      const value = backup.device?.[key]
      if (typeof value === 'string') localStorage.setItem(key, value)
    }
  }
  notifyLibraryChanged()
  return result
}
