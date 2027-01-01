import { sessionKey, type ITakeRecord, type PracticeRecord } from './practice'
import type { IGuitarTab, IPlaySession, ISettings, ITabAttributes } from './types'

export const BACKUP_INFO = 'backup.json'

export interface IBackupTab {
  id: string
  name: string
  /** Where the file is inside the backup. */
  path: string
  attributes: ITabAttributes
}

export interface IBackup {
  app: 'guitar-companion'
  version: 1
  exportedAt: string
  tabs: IBackupTab[]
  recordings: { audioId: string; path: string }[]
  sessions: IPlaySession[]
  records: PracticeRecord[]
  settings: ISettings
  /** Settings of the device itself, like the metronome. */
  device: Record<string, string>
}

export function parseBackup(data: unknown): IBackup {
  const backup = data as IBackup
  if (backup?.app !== 'guitar-companion') throw new Error('This is not a Guitar Companion backup.')
  if (backup.version !== 1) {
    throw new Error('This backup was made by a newer version of the app. Update the app first.')
  }
  const lists = [backup.tabs, backup.recordings, backup.sessions, backup.records]
  if (!lists.every(Array.isArray)) throw new Error('This backup is damaged.')
  return backup
}

/** Which tabs of a backup are already in the library: the same file, or one of the same name. */
export function matchTabs(
  tabs: IBackupTab[],
  library: IGuitarTab[]
): { known: Map<string, string>; missing: IBackupTab[] } {
  const known = new Map<string, string>()
  const free = new Map(library.map((t) => [t.id, t.name.toLowerCase()]))
  for (const tab of tabs) {
    if (free.delete(tab.id)) known.set(tab.id, tab.id)
  }
  for (const tab of tabs) {
    if (known.has(tab.id)) continue
    const same = [...free].find(([, name]) => name === tab.name.toLowerCase())
    if (!same) continue
    free.delete(same[0])
    known.set(tab.id, same[0])
  }
  return { known, missing: tabs.filter((t) => !known.has(t.id)) }
}

/**
 * The history entries to save. Imported tabs get new ids, so their entries are written again under
 * the new one, and an old entry that is still around is removed so nothing counts twice.
 */
export function sessionsToImport(
  sessions: IPlaySession[],
  ids: Map<string, string>,
  existing: IPlaySession[]
): IPlaySession[] {
  const present = new Map(existing.map((s) => [sessionKey(s), s]))
  return sessions.flatMap((session) => {
    const fid = ids.get(session.fid) ?? session.fid
    if (fid === session.fid) return [session]
    const old = present.get(sessionKey(session))
    const moved = { ...session, id: `${sessionKey(session)}@${fid}`, fid }
    return old && !old.del && old.fid !== fid ? [{ ...old, del: true }, moved] : [moved]
  })
}

/** The practice data to save, pointing at the tabs as they are called in this library. */
export function recordsToImport(
  records: PracticeRecord[],
  ids: Map<string, string>,
  audioIds: Map<string, string>,
  existing: PracticeRecord[],
  /** Whose version counts where both have one. */
  prefer: 'mine' | 'backup',
  now: number
): PracticeRecord[] {
  const present = new Map(existing.map((r) => [r.id, r]))
  const move = (fid: string): string => ids.get(fid) ?? fid
  return records.flatMap((record) => {
    const next = { ...record }
    if ('fid' in next) {
      const fid = move(next.fid)
      // Entries there is one of per song carry the tab's id in their own
      next.id = next.id.replace(`:${next.fid}`, `:${fid}`)
      next.fid = fid
    }
    if (next.kind === 'setlist') next.fids = next.fids.map(move)
    if (next.kind === 'routine') {
      next.blocks = next.blocks.map((b) => (b.fid ? { ...b, fid: move(b.fid) } : b))
    }
    if (next.kind === 'take') {
      const audioId = audioIds.get(next.audioId)
      if (!audioId) return []
      next.audioId = audioId
    }
    const mine = present.get(next.id)
    // What was removed here since the backup is what a restore is for
    if (mine && !mine.deleted && prefer === 'mine') {
      const orphaned = 'fid' in mine && 'fid' in next && mine.fid !== next.fid
      return orphaned ? [{ ...mine, fid: next.fid, updatedAt: now } as PracticeRecord] : []
    }
    return [mine ? { ...next, updatedAt: now } : next]
  })
}

export const isTake = (record: PracticeRecord): record is ITakeRecord =>
  record.kind === 'take' && !record.deleted
