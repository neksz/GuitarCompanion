import { useMemo, useSyncExternalStore } from 'react'
import {
  dropOldDeleted,
  mergeRecords,
  parseRecords,
  type IDrawingRecord,
  type IEarRecord,
  type IGoalRecord,
  type IResumeRecord,
  type IRoutineRecord,
  type ISectionRecord,
  type ISetlistRecord,
  type ISongRecord,
  type ITakeRecord,
  type PracticeRecord
} from '../../../shared/practice'
import { api } from './api'
import { localDb } from './localDb'
import { SyncedStore } from './syncedStore'

const DOC = 'practice_data.json'

interface RecordByKind {
  section: ISectionRecord
  song: ISongRecord
  resume: IResumeRecord
  drawing: IDrawingRecord
  routine: IRoutineRecord
  setlist: ISetlistRecord
  goal: IGoalRecord
  take: ITakeRecord
  ear: IEarRecord
}
type Kind = keyof RecordByKind

/** Loops, notes, routines and everything else the app remembers besides the tabs themselves. */
export const practiceStore = new SyncedStore<PracticeRecord>({
  name: DOC,
  remote: api,
  local: {
    get: () => localDb.get('kv', DOC),
    set: (value) => localDb.set('kv', DOC, value)
  },
  parse: parseRecords,
  serialize: (records) => ({ version: 1, records: dropOldDeleted(records) }),
  merge: mergeRecords,
  // Several small changes usually follow each other, like strokes of a drawing
  saveDelayMs: 4000
})

export const newId = (): string => crypto.randomUUID()

type Draft<T> = T extends PracticeRecord ? Omit<T, 'updatedAt'> : never

/** Adds an entry or replaces the one with the same id. */
export const saveRecord = (record: Draft<PracticeRecord>): Promise<void> =>
  practiceStore.put({ ...record, updatedAt: Date.now() } as PracticeRecord)

export const removeRecord = (record: PracticeRecord): Promise<void> =>
  practiceStore.put({ ...record, deleted: true, updatedAt: Date.now() })

/** An entry there is one of per song, like its notes. Creates it if needed. */
export function findRecord<K extends Kind>(kind: K, id: string): RecordByKind[K] | undefined {
  return practiceStore.getSnapshot().find((r) => r.kind === kind && r.id === id && !r.deleted) as
    | RecordByKind[K]
    | undefined
}

export async function updateSong(fid: string, changes: Partial<ISongRecord>): Promise<void> {
  await practiceStore.load()
  const id = `song:${fid}`
  await saveRecord({ ...findRecord('song', id), ...changes, id, kind: 'song', fid })
}

export async function updateResume(fid: string, changes: Partial<IResumeRecord>): Promise<void> {
  const id = `resume:${fid}`
  await saveRecord({ ...findRecord('resume', id), ...changes, id, kind: 'resume', fid })
}

/** All entries of one kind, updated when they change. Pass `fid` for one song's. */
export function useRecords<K extends Kind>(kind: K, fid?: string | null): RecordByKind[K][] {
  const records = useSyncExternalStore(practiceStore.subscribe, practiceStore.getSnapshot)
  return useMemo(
    () =>
      records.filter(
        (r) => r.kind === kind && !r.deleted && (fid === undefined || ('fid' in r && r.fid === fid))
      ) as RecordByKind[K][],
    [records, kind, fid]
  )
}

export const useSong = (fid: string | null | undefined): ISongRecord | undefined =>
  useRecords('song', fid ?? null)[0]
