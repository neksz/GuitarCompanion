import { useEffect, useMemo, useSyncExternalStore } from 'react'
import type { IPlaySession } from '../../../../shared/types'
import type { IRoutineRecord } from '../../../../shared/practice'
import { playSessionService } from '../../services/PlaySessionService'
import { saveRecord, useRecords } from '../../services/practiceStore'

const { store } = playSessionService

/** The practice history, kept up to date. */
export function useSessions(): IPlaySession[] {
  const all = useSyncExternalStore(store.subscribe, store.getSnapshot)
  useEffect(() => void store.load(), [])
  return useMemo(() => all.filter((s) => !s.del), [all])
}

const GOAL_ID = 'goal'

/** Minutes per week, 0 without a goal. */
export const useGoal = (): number =>
  useRecords('goal').find((g) => g.id === GOAL_ID)?.minutesPerWeek ?? 0
export const saveGoal = (minutesPerWeek: number): Promise<void> =>
  saveRecord({ id: GOAL_ID, kind: 'goal', minutesPerWeek })

export const routineMinutes = (routine: IRoutineRecord): number =>
  routine.blocks.reduce((sum, b) => sum + b.minutes, 0)

/** The routine planned for today, or else one without fixed days. */
export const routineForToday = (
  routines: IRoutineRecord[],
  day = new Date().getDay()
): IRoutineRecord | undefined =>
  routines.find((r) => r.days?.includes(day)) ?? routines.find((r) => !r.days?.length)
