import type { IGuitarTab, IPlaySession } from './types'

/** Practice that did not happen in a tab: lessons, improvising, tools. */
export const OTHER_PRACTICE = 'practice:'
export const isOtherPractice = (fid: string): boolean => fid.startsWith(OTHER_PRACTICE)

const pad = (n: number): string => String(n).padStart(2, '0')

/** The calendar day where the user is, such as "2026-03-09". */
export const localDay = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

export function startOfWeek(date: Date): Date {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
  return monday
}

export function secondsThisWeek(sessions: IPlaySession[], now = new Date()): number {
  const from = startOfWeek(now).getTime()
  return sessions.reduce((sum, s) => (new Date(s.ts).getTime() >= from ? sum + s.dur : sum), 0)
}

export const REVIEW_AFTER_DAYS = 30

/** Learned songs that were not opened for a while, the longest forgotten first. */
export function dueForReview(tabs: IGuitarTab[], now = Date.now()): IGuitarTab[] {
  const limit = now - REVIEW_AFTER_DAYS * 24 * 60 * 60 * 1000
  const lastOpened = (tab: IGuitarTab): number =>
    new Date(tab.attributes?.lastAccessed || tab.attributes?.createdAt || 0).getTime() || 0
  return tabs
    .filter((t) => t.attributes?.status === 'Learned' && lastOpened(t) < limit)
    .sort((a, b) => lastOpened(a) - lastOpened(b))
}

export interface ICalendarDay {
  day: string
  seconds: number
  /** 0 for nothing, then 1 to 4. */
  level: number
}

/** Whole weeks up to today, oldest first. Every week starts on Monday. */
export function practiceCalendar(
  sessions: IPlaySession[],
  weeks: number,
  now = new Date()
): ICalendarDay[][] {
  const perDay = new Map<string, number>()
  for (const s of sessions) {
    const day = localDay(new Date(s.ts))
    perDay.set(day, (perDay.get(day) || 0) + s.dur)
  }
  const day = startOfWeek(now)
  day.setDate(day.getDate() - (weeks - 1) * 7)
  const result: ICalendarDay[][] = []
  for (let week = 0; week < weeks; week++) {
    const days: ICalendarDay[] = []
    for (let i = 0; i < 7 && day <= now; i++) {
      const key = localDay(day)
      const seconds = perDay.get(key) || 0
      const minutes = seconds / 60
      const level = seconds === 0 ? 0 : minutes < 10 ? 1 : minutes < 30 ? 2 : minutes < 60 ? 3 : 4
      days.push({ day: key, seconds, level })
      day.setDate(day.getDate() + 1)
    }
    result.push(days)
  }
  return result
}

/** Days in a row with practice. Today may still be to come. */
export function practiceStreaks(
  sessions: IPlaySession[],
  now = new Date()
): { current: number; longest: number } {
  const days = new Set(sessions.map((s) => localDay(new Date(s.ts))))
  const step = (day: string, by: number): string => {
    const [y, m, d] = day.split('-').map(Number)
    return localDay(new Date(y, m - 1, d + by))
  }
  let longest = 0
  for (const day of days) {
    if (days.has(step(day, -1))) continue
    let length = 1
    for (let next = step(day, 1); days.has(next); next = step(next, 1)) length++
    longest = Math.max(longest, length)
  }
  const today = localDay(now)
  let current = 0
  for (let day = days.has(today) ? today : step(today, -1); days.has(day); day = step(day, -1)) {
    current++
  }
  return { current, longest }
}
