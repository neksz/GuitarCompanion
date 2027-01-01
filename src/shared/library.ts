import { parseTuning, STANDARD_TUNING, tuningDistance } from './music'
import type { IGuitarTab } from './types'

/** The saved artist, or the one a file name like "Eagles - Hotel California.pdf" starts with. */
export function artistOf(tab: IGuitarTab): string {
  const saved = tab.attributes?.artist?.trim()
  if (saved) return saved
  const name = tab.attributes?.displayName || tab.name
  const dash = name.search(/\s[-–—]\s/)
  return dash > 0 ? name.slice(0, dash).trim() : ''
}

/** Semitones of turning needed to play a tab. Large when its tuning is not understood. */
export function retuningFor(tab: IGuitarTab, guitar: number[]): number {
  const text = tab.attributes?.tuning
  const wanted = text?.trim() ? parseTuning(text) : STANDARD_TUNING
  return wanted ? tuningDistance(guitar, wanted) : 1000
}
