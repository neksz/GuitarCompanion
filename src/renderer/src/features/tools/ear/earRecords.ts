import { addResult, type EarExercise, type EarResult } from '../../../../../shared/ear'
import { localDay } from '../../../../../shared/planning'
import type { IEarRecord } from '../../../../../shared/practice'
import { findRecord, practiceStore, saveRecord } from '../../../services/practiceStore'

export const today = (): string => localDay(new Date())

const recordId = (exercise: EarExercise): string => `ear:${exercise}`

export const earRecord = (exercise: EarExercise): IEarRecord | undefined =>
  findRecord('ear', recordId(exercise))

export async function saveResult(exercise: EarExercise, result: EarResult): Promise<void> {
  // Without what is stored already, this would replace it
  await practiceStore.load()
  const progress = addResult(earRecord(exercise), result)
  await saveRecord({ id: recordId(exercise), kind: 'ear', exercise, ...progress })
}
