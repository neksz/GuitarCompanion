export type BeatLevel = 'accent' | 'normal' | 'mute'

export const MAX_BEATS = 16

/** What each beat of a bar sounds like. Missing beats are normal, and the first is accented. */
export const beatLevel = (accents: BeatLevel[], beat: number): BeatLevel =>
  accents[beat] ?? (beat === 0 ? 'accent' : 'normal')

export const nextBeatLevel = (level: BeatLevel): BeatLevel =>
  level === 'normal' ? 'accent' : level === 'accent' ? 'mute' : 'normal'

/** Bars without clicks, to test whether the player keeps time alone. */
export const isSilentBar = (bar: number, playBars: number, silentBars: number): boolean =>
  silentBars > 0 && bar % (playBars + silentBars) >= playBars

export interface ISpeedUp {
  on: boolean
  /** BPM added each time. */
  step: number
  everyBars: number
  to: number
}

/** The tempo in a bar, counting from the start. */
export function speedUpBpm(start: number, bar: number, speedUp: ISpeedUp): number {
  if (!speedUp.on || start >= speedUp.to) return start
  return Math.min(speedUp.to, start + Math.floor(bar / speedUp.everyBars) * speedUp.step)
}
