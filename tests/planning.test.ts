import { describe, expect, it } from 'vitest'
import {
  dueForReview,
  localDay,
  practiceCalendar,
  practiceStreaks,
  secondsThisWeek
} from '../src/shared/planning'
import { isSilentBar, speedUpBpm } from '../src/shared/metronome'
import type { IGuitarTab, IPlaySession } from '../src/shared/types'

/** Local time, so the results are the same in every time zone. */
const at = (day: number, hour = 12): Date => new Date(2026, 2, day, hour)
const session = (day: number, dur = 600, hour = 12): IPlaySession => ({
  ts: at(day, hour).toISOString(),
  fid: 'a',
  fn: 'Song',
  dur
})
// 2026-03-11 is a Wednesday
const now = at(11, 15)

describe('planning', () => {
  it('counts the week from Monday', () => {
    const sessions = [session(8, 100), session(9, 200, 0), session(11, 300)]
    expect(secondsThisWeek(sessions, now)).toBe(500)
  })

  it('counts streaks in local days and waits for today', () => {
    const days = [1, 2, 3, 4, 8, 9, 10].map((d) => session(d, 60, 23))
    expect(practiceStreaks(days, now)).toEqual({ current: 3, longest: 4 })
    expect(practiceStreaks([...days, session(11)], now).current).toBe(4)
    expect(practiceStreaks(days, at(12)).current).toBe(0)
    expect(practiceStreaks([], now)).toEqual({ current: 0, longest: 0 })
  })

  it('fills a calendar up to today', () => {
    const weeks = practiceCalendar([session(11, 60), session(11, 3600)], 3, now)
    expect(weeks.map((w) => w.length)).toEqual([7, 7, 3])
    expect(weeks[2][2]).toEqual({ day: '2026-03-11', seconds: 3660, level: 4 })
    expect(weeks[0][0].day).toBe('2026-02-23')
    expect(localDay(at(1))).toBe('2026-03-01')
  })

  it('finds learned songs nobody played for a month', () => {
    const tab = (id: string, status: string, lastAccessed: Date): IGuitarTab => ({
      id,
      name: id,
      size: 1,
      type: 'pdf',
      attributes: { status, lastAccessed: lastAccessed.toISOString() }
    })
    const tabs = [
      tab('old', 'Learned', new Date(2026, 1, 1)),
      tab('older', 'Learned', new Date(2025, 1, 1)),
      tab('fresh', 'Learned', at(1)),
      tab('learning', 'Learning', new Date(2025, 1, 1))
    ]
    expect(dueForReview(tabs, now.getTime()).map((t) => t.id)).toEqual(['older', 'old'])
  })
})

describe('metronome', () => {
  it('speeds up every few bars, up to the limit', () => {
    const plan = { on: true, step: 5, everyBars: 4, to: 112 }
    expect([0, 3, 4, 8, 12, 99].map((bar) => speedUpBpm(100, bar, plan))).toEqual([
      100, 100, 105, 110, 112, 112
    ])
    expect(speedUpBpm(130, 8, plan)).toBe(130)
  })

  it('leaves out bars', () => {
    expect([0, 1, 2, 3, 4, 5].map((bar) => isSilentBar(bar, 2, 1))).toEqual([
      false,
      false,
      true,
      false,
      false,
      true
    ])
    expect(isSilentBar(7, 4, 0)).toBe(false)
  })
})
