import { create } from 'zustand'

/** Whether MEGA can be reached. Everything still works without, and is saved there later. */
export const useConnection = create<{ online: boolean }>(() => ({ online: true }))

export const LIBRARY_CHANGED = 'guitar-companion:library-changed'
export const RECONNECTED = 'guitar-companion:reconnected'

/** Tells the open screens to load their lists again. */
export const notifyLibraryChanged = (): void => {
  window.dispatchEvent(new Event(LIBRARY_CHANGED))
}
