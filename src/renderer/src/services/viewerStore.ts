import { create } from 'zustand'
import type { IGuitarTab, ITabAttributes } from '../../../shared/types'
import type { IResumeRecord, ISectionRecord } from '../../../shared/practice'
import { getFileType, type TabFileType } from '../../../shared/fileType'
import { useMetronomeStore } from '../utils/useMetronomeStore'
import { api } from './api'
import { notifyLibraryChanged } from './connection'
import { playSessionService } from './PlaySessionService'
import { findRecord, practiceStore } from './practiceStore'
import { finishPracticeTimer, startPracticeTimer } from './practiceTimer'

export interface IOpenTab {
  kind: Exclude<TabFileType, 'other'>
  tab: IGuitarTab
  name: string
  data: Uint8Array<ArrayBuffer>
  /** Where the song was left last time. */
  resume?: IResumeRecord
  /** A section to go to right away. */
  section?: ISectionRecord
}

/** Songs to go through one after another. */
export interface IPlayQueue {
  name: string
  fids: string[]
  index: number
}

interface ViewerStore {
  active: IOpenTab | null
  openingId: string | null
  error: string | null
  queue: IPlayQueue | null
}

/** The open tab. One for the whole app, so every screen opens tabs the same way. */
export const useViewerStore = create<ViewerStore>(() => ({
  active: null,
  openingId: null,
  error: null,
  queue: null
}))

const titleOf = (tab: IGuitarTab): string => tab.attributes?.displayName || tab.name

/** Closing saves the time, which has to come after the play count was saved. */
let countSaved: Promise<unknown> = Promise.resolve()

const patchActive = (id: string, attributes: ITabAttributes): void => {
  const { active } = useViewerStore.getState()
  if (active?.tab.id !== id) return
  const tab = { ...active.tab, attributes: { ...active.tab.attributes, ...attributes } }
  useViewerStore.setState({ active: { ...active, tab } })
}

const saveAttributes = async (id: string, attributes: ITabAttributes): Promise<void> => {
  const res = await api.updateAttributes(id, attributes)
  if (!res.success) console.error('[viewer] Could not save tab details:', res.error)
}

interface OpenOptions {
  section?: ISectionRecord
  queue?: IPlayQueue | null
}

export async function openTab(tab: IGuitarTab, options: OpenOptions = {}): Promise<boolean> {
  if (useViewerStore.getState().openingId) return false
  const kind = getFileType(tab.name)
  useViewerStore.setState({ openingId: tab.id, error: null })
  try {
    if (kind === 'other') {
      const res = await api.openExternally(tab.id, tab.name)
      if (!res.success) throw new Error(res.error || 'Could not open the file')
      await countPlay(tab)
      await playSessionService.recordSession({ fid: tab.id, fn: titleOf(tab), dur: 1 })
      notifyLibraryChanged()
      return true
    }

    const [res] = await Promise.all([
      api.readFile(tab.id),
      // Only what is on this device is waited for; the cloud copy may take longer than the tab
      practiceStore.loadLocalCopy()
    ])
    if (!res.success || !res.data) throw new Error(res.error || 'Could not open the tab')

    await closeTab({ keepQueue: true })
    useMetronomeStore.getState().stop()
    const counted = countPlay(tab)
    countSaved = counted
    startPracticeTimer({ id: tab.id, name: titleOf(tab) })
    useViewerStore.setState({
      active: {
        kind,
        tab: { ...tab, attributes: { ...tab.attributes, ...playCount(tab) } },
        name: titleOf(tab),
        data: res.data,
        resume: findRecord('resume', `resume:${tab.id}`),
        section: options.section
      },
      queue: options.queue ?? null
    })
    counted.then(notifyLibraryChanged)
    return true
  } catch (err) {
    console.error('[viewer] Failed to open a tab:', err)
    useViewerStore.setState({ error: err instanceof Error ? err.message : String(err) })
    return false
  } finally {
    useViewerStore.setState({ openingId: null })
  }
}

const playCount = (tab: IGuitarTab): ITabAttributes => ({
  lastAccessed: new Date().toISOString(),
  timesPlayed: (tab.attributes?.timesPlayed || 0) + 1
})

const countPlay = (tab: IGuitarTab): Promise<void> => saveAttributes(tab.id, playCount(tab))

/** Closes the open tab and saves the practice time. */
export async function closeTab({ keepQueue = false } = {}): Promise<void> {
  const { active, queue } = useViewerStore.getState()
  if (!active) return
  useMetronomeStore.getState().stop()
  useViewerStore.setState({ active: null, queue: keepQueue ? queue : null })
  const { tab } = active
  const saved = countSaved
  const seconds = await finishPracticeTimer()
  // Not waited for: the session is already safe, and the next tab should not wait for the cloud
  saved
    .then(() =>
      saveAttributes(tab.id, {
        secondsPlayed: (tab.attributes?.secondsPlayed || 0) + seconds,
        lastAccessed: new Date().toISOString()
      })
    )
    .then(notifyLibraryChanged)
}

/** Opens a tab by id, for lists that only remember which tab it was. */
export async function openTabById(fid: string, options: OpenOptions = {}): Promise<boolean> {
  const tab = (await api.getFiles()).find((t) => t.id === fid)
  if (tab) return openTab(tab, options)
  useViewerStore.setState({ error: 'This tab is no longer in your library.' })
  return false
}

export const stepQueue = async (step: 1 | -1): Promise<void> => {
  const { queue } = useViewerStore.getState()
  if (!queue) return
  const index = queue.index + step
  if (index < 0 || index >= queue.fids.length) return
  await openTabById(queue.fids[index], { queue: { ...queue, index } })
}

// The metronome and the players announce a new saved tempo this way
window.addEventListener('guitar-companion:tempo-saved', (e) => {
  const { tabId, tempo } = (e as CustomEvent<{ tabId: string; tempo: number }>).detail || {}
  if (tabId) patchActive(tabId, { tempo })
})

/** Saves details of a tab and shows them in the open viewer as well. */
export async function updateTab(id: string, attributes: ITabAttributes): Promise<void> {
  patchActive(id, attributes)
  await saveAttributes(id, attributes)
  notifyLibraryChanged()
}
