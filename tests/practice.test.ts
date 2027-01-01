import { describe, expect, it } from 'vitest'
import {
  bestSpeed,
  dropOldDeleted,
  mergeRecords,
  mergeSessions,
  parseRecords,
  parseSessions,
  type ISongRecord
} from '../src/shared/practice'
import type { IPlaySession } from '../src/shared/types'

const session = (id: string, dur = 60, extra: Partial<IPlaySession> = {}): IPlaySession => ({
  id,
  ts: `2026-01-0${id.length}T10:00:00.000Z`,
  fid: 'tab',
  fn: 'Song',
  dur,
  ...extra
})
const song = (fid: string, updatedAt: number, extra: Partial<ISongRecord> = {}): ISongRecord => ({
  id: `song:${fid}`,
  kind: 'song',
  fid,
  updatedAt,
  ...extra
})

describe('practice history', () => {
  it('keeps sessions from both devices', () => {
    const merged = mergeSessions([session('a'), session('bb')], [session('bb'), session('ccc')])
    expect(merged.map((s) => s.id)).toEqual(['a', 'bb', 'ccc'])
  })

  it('keeps the longer copy, and a removed entry stays removed', () => {
    expect(mergeSessions([session('a', 30)], [session('a', 90)])[0].dur).toBe(90)
    for (const lists of [
      [[session('a', 30, { del: true })], [session('a', 90)]],
      [[session('a', 90)], [session('a', 30, { del: true })]]
    ]) {
      expect(mergeSessions(...lists)[0].del).toBe(true)
    }
  })

  it('recognises old entries without an id', () => {
    const old = session('a', 60, { id: undefined })
    expect(mergeSessions([old], [{ ...old }])).toHaveLength(1)
  })

  it('reads both stored formats and refuses anything else', () => {
    expect(parseSessions([session('a')])).toHaveLength(1)
    expect(parseSessions({ sessions: [session('a'), null] })).toHaveLength(1)
    expect(() => parseSessions({})).toThrow()
    expect(() => parseSessions(null)).toThrow()
  })
})

describe('practice data', () => {
  it('keeps the newest version, whichever list comes first', () => {
    const older = song('x', 1, { note: 'old' })
    const newer = song('x', 2, { note: 'new' })
    expect(mergeRecords([older], [newer])).toEqual([newer])
    expect(mergeRecords([newer], [older])).toEqual([newer])
  })

  it('picks the same winner on both devices when the times are equal', () => {
    const a = song('x', 1, { note: 'a' })
    const b = song('x', 1, { note: 'b' })
    expect(mergeRecords([a], [b])).toEqual(mergeRecords([b], [a]))
  })

  it('forgets removed entries only after a long time', () => {
    const day = 24 * 60 * 60 * 1000
    const removed = song('x', 0, { deleted: true })
    expect(dropOldDeleted([removed], 30 * day)).toHaveLength(1)
    expect(dropOldDeleted([removed], 200 * day)).toHaveLength(0)
    expect(dropOldDeleted([song('x', 0)], 200 * day)).toHaveLength(1)
  })

  it('refuses a file it does not understand', () => {
    expect(() => parseRecords([])).toThrow()
    expect(parseRecords({ records: [song('x', 1), { id: 4 }] })).toHaveLength(1)
  })

  it('finds the best speed', () => {
    expect(bestSpeed(undefined)).toBe(0)
    expect(bestSpeed([90, 120, 100].map((bpm) => ({ ts: '', bpm })))).toBe(120)
  })
})
