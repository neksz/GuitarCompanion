import { missingDisplayNames } from '../../../shared/tabName'
import type { IGuitarTab } from '../../../shared/types'
import { api } from './api'
import { useConnection } from './connection'

/** Names that are shown already, but still have to be saved. */
let pending = new Map<string, string>()
let saving = false

/**
 * Gives every tab without a display name one made from its file name, and saves those in the
 * background. The files keep their names. When interrupted, it goes on the next time.
 */
export function withDisplayNames(tabs: IGuitarTab[]): IGuitarTab[] {
  const names = missingDisplayNames(tabs)
  pending = new Map(names)
  void savePending()
  return tabs.map((tab) => {
    const displayName = names.get(tab.id)
    return displayName ? { ...tab, attributes: { ...tab.attributes, displayName } } : tab
  })
}

/** For a tab that is being edited or deleted, so that its new details are not overwritten. */
export const forgetDisplayName = (id: string): boolean => pending.delete(id)

/** One at a time: a library can have hundreds of tabs, and MEGA limits how much is sent at once. */
async function savePending(): Promise<void> {
  if (saving) return
  saving = true
  try {
    while (pending.size > 0 && useConnection.getState().online) {
      const [id, displayName] = pending.entries().next().value!
      pending.delete(id)
      const res = await api.updateAttributes(id, { displayName })
      if (!res.success) throw new Error(res.error)
    }
  } catch (err) {
    // The names are made again when the library is loaded the next time
    console.warn('[displayNames] Could not save all names:', err)
    pending.clear()
  } finally {
    saving = false
  }
}
