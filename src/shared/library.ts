import type { IGuitarTab } from './types'

/** The saved artist, or the one a file name like "Eagles - Hotel California.pdf" starts with. */
export function artistOf(tab: IGuitarTab): string {
  const saved = tab.attributes?.artist?.trim()
  if (saved) return saved
  const name = tab.attributes?.displayName || tab.name
  const dash = name.search(/\s[-–—]\s/)
  return dash > 0 ? name.slice(0, dash).trim() : ''
}
