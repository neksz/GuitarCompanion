import { IGuitarTab } from '../../../shared/types'
import { api } from './api'

interface OpenedTab {
  /** The tab with this opening counted. Use it as the base for anything saved later. */
  tab: IGuitarTab
  /** Settles when the count is stored. Never rejects: a failed count must not block reading. */
  saved: Promise<void>
  file: ReturnType<typeof api.openFile>
}

/** Downloads a tab and counts the play at the same time, so neither waits for the other. */
export function openTabFile(tab: IGuitarTab): OpenedTab {
  const attributes = {
    ...tab.attributes,
    lastAccessed: new Date().toISOString(),
    timesPlayed: (tab.attributes?.timesPlayed || 0) + 1
  }
  const file = api.openFile(tab.id, tab.name)
  const saved = api
    .updateAttributes(tab.id, attributes)
    .then((res) => {
      if (!res.success) console.error('[tabOpening] Could not save the play count:', res.error)
    })
    .catch((err) => console.error('[tabOpening] Could not save the play count:', err))
  return { tab: { ...tab, attributes }, saved, file }
}
