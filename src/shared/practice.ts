import type { IPlaySession } from './types'

// --- Practice history ---------------------------------------------------------------------------

/** Older entries have no id. Their content identifies them just as well. */
export const sessionKey = (s: IPlaySession): string => s.id || `${s.ts}|${s.fid}|${s.dur}`

/** Every session once. If an entry differs, the removed one wins, then the longer one. */
export function mergeSessions(...lists: IPlaySession[][]): IPlaySession[] {
  const byKey = new Map<string, IPlaySession>()
  for (const session of lists.flat()) {
    const key = sessionKey(session)
    const known = byKey.get(key)
    if (!known || (!known.del && (session.del || session.dur > known.dur))) byKey.set(key, session)
  }
  return [...byKey.values()].sort((a, b) => a.ts.localeCompare(b.ts))
}

/** Accepts both stored formats: a plain list, and a list inside an object. */
export function parseSessions(data: unknown): IPlaySession[] {
  const list = Array.isArray(data) ? data : (data as { sessions?: unknown })?.sessions
  if (!Array.isArray(list)) throw new Error('Not a practice history')
  return list.filter((s) => s && typeof s.ts === 'string' && typeof s.dur === 'number')
}

// --- Practice data ------------------------------------------------------------------------------

interface RecordBase {
  id: string
  /** Milliseconds. The newest version of an entry wins when devices disagree. */
  updatedAt: number
  deleted?: boolean
}

export type SectionProgress = 'new' | 'slow' | 'speed' | 'memorized'

export interface ISpeedEntry {
  ts: string
  bpm: number
}

/** A named part of a song: a loop in a score, or a spot in a PDF or text. */
export interface ISectionRecord extends RecordBase {
  kind: 'section'
  fid: string
  name: string
  /** Scores: where the loop starts and ends, in MIDI ticks. */
  startTick?: number
  endTick?: number
  /** Scores: "Bars 3–8". */
  bars?: string
  /** PDFs: page number. Text: 1. */
  page?: number
  /** PDFs and text: how far down, from 0 to 1. */
  y?: number
  progress?: SectionProgress
  note?: string
  speeds?: ISpeedEntry[]
}

export interface ISongLink {
  title: string
  url: string
}

export interface ISongRecord extends RecordBase {
  kind: 'song'
  fid: string
  note?: string
  links?: ISongLink[]
  speeds?: ISpeedEntry[]
  /** Auto-scroll, in pixels per second. */
  scrollSpeed?: number
}

/** Where the song was left. */
export interface IResumeRecord extends RecordBase {
  kind: 'resume'
  fid: string
  page?: number
  zoom?: number
  scroll?: number
  track?: number
  speed?: number
  /** Semitones. */
  pitch?: number
  tick?: number
  loop?: { startTick: number; endTick: number; label: string } | null
}

export interface IDrawingStroke {
  tool: 'pen' | 'highlight'
  color: string
  /** x, y, x, y... as parts of the page size, from 0 to 1. */
  points: number[]
}

export interface IDrawingRecord extends RecordBase {
  kind: 'drawing'
  fid: string
  page: number
  strokes: IDrawingStroke[]
}

export interface IRoutineBlock {
  id: string
  title: string
  minutes: number
  /** What to open: a tab, one of its sections, or a tool. */
  fid?: string
  sectionId?: string
  tool?: string
}

export interface IRoutineRecord extends RecordBase {
  kind: 'routine'
  name: string
  /** Weekdays it is planned for, 0 for Sunday. */
  days?: number[]
  blocks: IRoutineBlock[]
}

export interface ISetlistRecord extends RecordBase {
  kind: 'setlist'
  name: string
  fids: string[]
}

export interface IGoalRecord extends RecordBase {
  kind: 'goal'
  minutesPerWeek: number
}

/** A recording stored as a file of its own in the MEGA folder. */
export interface ITakeRecord extends RecordBase {
  kind: 'take'
  fid: string
  /** The audio file's id. */
  audioId: string
  name: string
  seconds: number
  createdAt: string
}

/** What ear training knows about one interval, scale degree, chord... */
export interface IEarItem {
  /** The last first tries, 1 for right and 0 for wrong. */
  recent: number[]
  /** How long right answers take, as a moving average. */
  ms?: number
  /** The day of the last miss, until it was right on a later one. */
  missedOn?: string
  /** How often it was answered with what, right answers included. */
  mixed: Record<string, number>
}

/** Progress in one ear training exercise. */
export interface IEarRecord extends RecordBase {
  kind: 'ear'
  exercise: string
  items: Record<string, IEarItem>
  /** One entry for each day and level, the latest last. */
  days: { day: string; level: number; asked: number; right: number; hearings: number }[]
}

export type PracticeRecord =
  | ISectionRecord
  | ISongRecord
  | IResumeRecord
  | IDrawingRecord
  | IRoutineRecord
  | ISetlistRecord
  | IGoalRecord
  | ITakeRecord
  | IEarRecord

/** Long enough for every device to hear that something was removed. */
const KEEP_DELETED_MS = 180 * 24 * 60 * 60 * 1000

export function mergeRecords(...lists: PracticeRecord[][]): PracticeRecord[] {
  const byId = new Map<string, PracticeRecord>()
  for (const record of lists.flat()) {
    const known = byId.get(record.id)
    const newer =
      !known ||
      record.updatedAt > known.updatedAt ||
      // The same moment on two devices: pick the same winner on both
      (record.updatedAt === known.updatedAt && JSON.stringify(record) > JSON.stringify(known))
    if (newer) byId.set(record.id, record)
  }
  return [...byId.values()]
}

export const dropOldDeleted = (records: PracticeRecord[], now = Date.now()): PracticeRecord[] =>
  records.filter((r) => !r.deleted || now - r.updatedAt < KEEP_DELETED_MS)

export function parseRecords(data: unknown): PracticeRecord[] {
  const list = (data as { records?: unknown })?.records
  if (!Array.isArray(list)) throw new Error('Not practice data')
  return list.filter((r) => r && typeof r.id === 'string' && typeof r.updatedAt === 'number')
}

export const bestSpeed = (speeds: ISpeedEntry[] | undefined): number =>
  Math.max(0, ...(speeds || []).map((s) => s.bpm))
