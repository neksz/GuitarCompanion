import { create } from 'zustand'
import { OTHER_PRACTICE } from '../../../shared/planning'
import type { IRoutineBlock, IRoutineRecord, ISetlistRecord } from '../../../shared/practice'
import { openTool } from '../features/tools/toolList'
import type { ToolId } from './navigation'
import { playPitches } from './guitarSound'
import { playSessionService } from './PlaySessionService'
import { findRecord } from './practiceStore'
import { closeTab, openTabById } from './viewerStore'

interface RoutineRun {
  routine: IRoutineRecord | null
  index: number
  /** Seconds spent on the current block. */
  elapsed: number
  /** Seconds spent on the blocks before it. */
  before: number
  paused: boolean
  done: boolean
}

const IDLE: RoutineRun = {
  routine: null,
  index: 0,
  elapsed: 0,
  before: 0,
  paused: false,
  done: false
}

export const useRoutineRun = create<RoutineRun>(() => IDLE)

let interval: ReturnType<typeof setInterval> | null = null
/** Opening a tab takes a moment, and a second tap meanwhile would skip a block. */
let moving = false

const currentBlock = (): IRoutineBlock | undefined => {
  const { routine, index, done } = useRoutineRun.getState()
  return done ? undefined : routine?.blocks[index]
}

function tick(): void {
  const { paused, elapsed } = useRoutineRun.getState()
  const block = currentBlock()
  if (!block || paused || moving) return
  useRoutineRun.setState({ elapsed: elapsed + 1 })
  // Only a sign: whoever is in the middle of something should be able to finish it
  if (elapsed + 1 === block.minutes * 60) playPitches([64, 71, 76], 0.18)
}

async function openBlock(block: IRoutineBlock): Promise<void> {
  if (block.fid) {
    const section = block.sectionId ? findRecord('section', block.sectionId) : undefined
    await openTabById(block.fid, { section })
    return
  }
  await closeTab()
  if (block.tool) openTool(block.tool as ToolId)
}

/** Tabs record their own time. The rest of a routine is practice as well. */
async function recordBlock(): Promise<void> {
  const block = currentBlock()
  const { elapsed } = useRoutineRun.getState()
  if (!block || block.fid || elapsed < 20) return
  await playSessionService.recordSession({
    fid: OTHER_PRACTICE + block.title.toLowerCase(),
    fn: block.title,
    dur: elapsed
  })
}

async function move(action: () => Promise<void>): Promise<void> {
  if (moving) return
  moving = true
  try {
    await action()
  } finally {
    moving = false
  }
}

export const startRoutine = (routine: IRoutineRecord): Promise<void> =>
  move(async () => {
    if (routine.blocks.length === 0) return
    await recordBlock()
    useRoutineRun.setState({ ...IDLE, routine })
    interval ??= setInterval(tick, 1000)
    await openBlock(routine.blocks[0])
  })

export const nextBlock = (): Promise<void> =>
  move(async () => {
    const { routine, index, elapsed, before } = useRoutineRun.getState()
    if (!routine) return
    await recordBlock()
    const next = routine.blocks[index + 1]
    if (next) {
      useRoutineRun.setState({
        index: index + 1,
        elapsed: 0,
        before: before + elapsed,
        paused: false
      })
      await openBlock(next)
    } else {
      useRoutineRun.setState({ before: before + elapsed, done: true })
      await closeTab()
    }
  })

/** Leaves the open tab as it is. */
export const stopRoutine = (): Promise<void> =>
  move(async () => {
    await recordBlock()
    if (interval) clearInterval(interval)
    interval = null
    useRoutineRun.setState(IDLE)
  })

export const toggleRoutinePause = (): void => useRoutineRun.setState((s) => ({ paused: !s.paused }))

export async function playSetlist(setlist: ISetlistRecord, libraryIds: Set<string>): Promise<void> {
  const fids = setlist.fids.filter((id) => libraryIds.has(id))
  if (fids.length > 0) await openTabById(fids[0], { queue: { name: setlist.name, fids, index: 0 } })
}
