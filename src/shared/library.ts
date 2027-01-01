import { titleOf } from './tabName'
import type { IGuitarTab } from './types'

/** The saved artist, or the one a title like "Eagles - Hotel California" starts with. */
export function artistOf(tab: IGuitarTab): string {
  const saved = tab.attributes?.artist?.trim()
  if (saved) return saved
  const name = titleOf(tab)
  const dash = name.search(/\s[-–—]\s/)
  return dash > 0 ? name.slice(0, dash).trim() : ''
}
