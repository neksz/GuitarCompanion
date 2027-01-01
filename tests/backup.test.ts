import { describe, expect, it } from 'vitest'
import { matchTabs, recordsToImport, sessionsToImport, type IBackupTab } from '../src/shared/backup'
import { artistOf, retuningFor } from '../src/shared/library'
import { parseTuning, STANDARD_TUNING } from '../src/shared/music'
import { mergeRecords, mergeSessions, type PracticeRecord } from '../src/shared/practice'
import type { IGuitarTab } from '../src/shared/types'

const tab = (id: string, name: string, attributes = {}): IGuitarTab => ({
  id,
  name,
  size: 1,
  type: 'pdf',
  attributes
})
const saved = (id: string, name: string): IBackupTab => ({ id, name, path: name, attributes: {} })

describe('importing a backup', () => {
  it('matches tabs by id first, then by name, each only once', () => {
    const library = [tab('a', 'Renamed.pdf'), tab('x', 'song.pdf')]
    const { known, missing } = matchTabs(
      [saved('a', 'Old.pdf'), saved('b', 'Song.pdf'), saved('c', 'Song.pdf')],
      library
    )
    expect([...known]).toEqual([
      ['a', 'a'],
      ['b', 'x']
    ])
    expect(missing.map((t) => t.id)).toEqual(['c'])
  })

  it('moves history to the new tab without counting anything twice', () => {
    const old = { id: 's1', ts: '2026-01-01T10:00:00Z', fid: 'a', fn: 'Song', dur: 60 }
    const ids = new Map([['a', 'new']])
    const once = mergeSessions([old], sessionsToImport([old], ids, [old]))
    const twice = mergeSessions(once, sessionsToImport([old], ids, once))
    for (const result of [once, twice]) {
      const live = result.filter((s) => !s.del)
      expect(live).toHaveLength(1)
      expect(live[0].fid).toBe('new')
    }
  })

  const note = (changes: object): PracticeRecord =>
    ({ id: 'song:a', kind: 'song', fid: 'a', note: 'backup', updatedAt: 10, ...changes }) as never

  it('points practice data at the new ids', () => {
    const ids = new Map([['a', 'new']])
    const records: PracticeRecord[] = [
      note({}),
      { id: 'drawing:a:2', kind: 'drawing', fid: 'a', page: 2, strokes: [], updatedAt: 1 },
      { id: 'l', kind: 'setlist', name: 'Gig', fids: ['a', 'b'], updatedAt: 1 },
      {
        id: 'r',
        kind: 'routine',
        name: 'Daily',
        blocks: [{ id: '1', title: 'Solo', minutes: 5, fid: 'a' }],
        updatedAt: 1
      },
      {
        id: 't',
        kind: 'take',
        fid: 'a',
        audioId: 'old-audio',
        name: 'Take',
        seconds: 3,
        createdAt: '',
        updatedAt: 1
      }
    ]
    const audio = new Map([['old-audio', 'new-audio']])
    const result = recordsToImport(records, ids, audio, [], 'mine', 99)
    expect(result.map((r) => r.id)).toEqual(['song:new', 'drawing:new:2', 'l', 'r', 't'])
    expect(result[2]).toMatchObject({ fids: ['new', 'b'] })
    expect(result[3]).toMatchObject({ blocks: [{ fid: 'new' }] })
    expect(result[4]).toMatchObject({ fid: 'new', audioId: 'new-audio' })
    // A recording that could not be uploaded leaves no dead entry behind
    expect(recordsToImport(records, ids, new Map(), [], 'mine', 99)).toHaveLength(4)
  })

  it('keeps mine, uses the backup, or brings back what was removed', () => {
    const mine = note({ note: 'mine', updatedAt: 50 })
    const after = (existing: PracticeRecord, prefer: 'mine' | 'backup'): PracticeRecord =>
      mergeRecords(
        [existing],
        recordsToImport([note({})], new Map(), new Map(), [existing], prefer, 99)
      )[0]
    expect(after(mine, 'mine')).toMatchObject({ note: 'mine' })
    expect(after(mine, 'backup')).toMatchObject({ note: 'backup' })
    expect(after({ ...mine, deleted: true }, 'mine')).toMatchObject({ note: 'backup' })
    expect(after({ ...mine, deleted: true }, 'mine').deleted).toBeUndefined()
  })
})

describe('library', () => {
  it('finds the artist', () => {
    expect(artistOf(tab('1', 'x.pdf', { artist: ' Tool ' }))).toBe('Tool')
    expect(artistOf(tab('1', 'Eagles - Hotel California.pdf'))).toBe('Eagles')
    expect(artistOf(tab('1', 'Warm-up.pdf'))).toBe('')
  })

  it('knows how much retuning a tab needs', () => {
    expect(retuningFor(tab('1', 'a'), STANDARD_TUNING)).toBe(0)
    expect(retuningFor(tab('1', 'a', { tuning: 'Drop D' }), STANDARD_TUNING)).toBe(2)
    expect(retuningFor(tab('1', 'a', { tuning: 'weird' }), STANDARD_TUNING)).toBeGreaterThan(99)
    expect(parseTuning('FADGBE')).toEqual([41, 45, 50, 55, 59, 64])
  })
})
