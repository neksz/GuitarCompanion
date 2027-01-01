import { create } from 'zustand'
import { newSessionId, playSessionService } from './PlaySessionService'

const DRAFT_KEY = 'gc_session_draft:'
const IDLE_KEY = 'gc_idle_minutes'
const DRAFT_EVERY_S = 5
/** Background pages are slowed down a lot, so a quiet draft is only abandoned after this long. */
const DRAFT_ABANDONED_MS = 3 * 60_000
export const DEFAULT_IDLE_MINUTES = 10

interface ISessionDraft {
  id: string
  fid: string
  fn: string
  ts: string
  dur: number
  beat: number
}

interface PracticeTimerState {
  seconds: number
  /** "idle" resumes by itself on the next touch. "manual" waits for the user. */
  paused: false | 'idle' | 'manual'
}

/** The practice time of the tab that is open right now. */
export const usePracticeTimer = create<PracticeTimerState>(() => ({ seconds: 0, paused: false }))

/** Minutes without activity before the time stops counting. 0 turns that off. */
export const getIdleMinutes = (): number => {
  const saved = localStorage.getItem(IDLE_KEY)
  const minutes = saved === null ? NaN : Number(saved)
  return Number.isFinite(minutes) && minutes >= 0 ? minutes : DEFAULT_IDLE_MINUTES
}
export const setIdleMinutes = (minutes: number): void =>
  localStorage.setItem(IDLE_KEY, String(minutes))

let draft: ISessionDraft | null = null
let interval: ReturnType<typeof setInterval> | null = null
let lastActivity = 0
/** Things that run by themselves while the user plays along, like playback. */
const busy = new Set<string>()

const ACTIVITY_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const

const saveDraft = (): void => {
  if (!draft) return
  const { seconds } = usePracticeTimer.getState()
  if (seconds === 0) return
  draft = { ...draft, dur: seconds, beat: Date.now() }
  try {
    localStorage.setItem(DRAFT_KEY + draft.id, JSON.stringify(draft))
  } catch {
    // Storage is full or blocked. The session is still saved when the tab is closed.
  }
}

const noteActivity = (): void => {
  lastActivity = Date.now()
  if (usePracticeTimer.getState().paused === 'idle') usePracticeTimer.setState({ paused: false })
}

const tick = (): void => {
  if (document.hidden) return
  const { paused, seconds } = usePracticeTimer.getState()
  if (busy.size > 0) noteActivity()
  const idleMs = getIdleMinutes() * 60_000
  if (!paused && idleMs > 0 && Date.now() - lastActivity > idleMs) {
    usePracticeTimer.setState({ paused: 'idle' })
    saveDraft()
    return
  }
  if (paused) return
  usePracticeTimer.setState({ seconds: seconds + 1 })
  if ((seconds + 1) % DRAFT_EVERY_S === 0) saveDraft()
}

/** Marks something as running, so the time keeps counting without anyone touching the screen. */
export const setPracticeBusy = (source: string, active: boolean): void => {
  if (active) busy.add(source)
  else busy.delete(source)
}

export const togglePracticePause = (): void => {
  const { paused } = usePracticeTimer.getState()
  lastActivity = Date.now()
  usePracticeTimer.setState({ paused: paused ? false : 'manual' })
}

export function startPracticeTimer(tab: { id: string; name: string }): void {
  if (interval) clearInterval(interval)
  draft = {
    id: newSessionId(),
    fid: tab.id,
    fn: tab.name,
    ts: new Date().toISOString(),
    dur: 0,
    beat: Date.now()
  }
  lastActivity = Date.now()
  usePracticeTimer.setState({ seconds: 0, paused: false })
  interval = setInterval(tick, 1000)
  ACTIVITY_EVENTS.forEach((e) => window.addEventListener(e, noteActivity, { passive: true }))
  window.addEventListener('pagehide', saveDraft)
  document.addEventListener('visibilitychange', saveDraft)
}

/** Stops counting and adds the session to the practice history. Returns its length in seconds. */
export async function finishPracticeTimer(): Promise<number> {
  const finished = draft
  if (!finished) return 0
  const seconds = Math.max(1, usePracticeTimer.getState().seconds)
  if (interval) clearInterval(interval)
  interval = null
  draft = null
  busy.clear()
  ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, noteActivity))
  window.removeEventListener('pagehide', saveDraft)
  document.removeEventListener('visibilitychange', saveDraft)
  await playSessionService.recordSession({ ...finished, dur: seconds })
  localStorage.removeItem(DRAFT_KEY + finished.id)
  return seconds
}

/** Saves sessions that were cut off because the app was closed with a tab open. */
export async function recoverDrafts(
  onRecovered: (session: { fid: string; dur: number }) => Promise<void>
): Promise<number> {
  const keys = Object.keys(localStorage).filter((key) => key.startsWith(DRAFT_KEY))
  let recovered = 0
  for (const key of keys) {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || '') as ISessionDraft
      // Still counting, here or in another window
      if (saved.id === draft?.id || Date.now() - saved.beat < DRAFT_ABANDONED_MS) continue
      await playSessionService.recordSession(saved)
      localStorage.removeItem(key)
      await onRecovered(saved)
      recovered++
    } catch (err) {
      console.error('[practiceTimer] Could not recover a session:', err)
      localStorage.removeItem(key)
    }
  }
  return recovered
}

export const hasDrafts = (): boolean =>
  Object.keys(localStorage).some((key) => key.startsWith(DRAFT_KEY))
export const DRAFT_RETRY_MS = DRAFT_ABANDONED_MS + 5000
