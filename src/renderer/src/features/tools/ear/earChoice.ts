import { EXERCISES, type EarExercise } from '../../../../../shared/ear'

export type EarChoice = EarExercise | 'mix'

export const CHOICES: EarChoice[] = ['mix', ...(Object.keys(EXERCISES) as EarExercise[])]

export const choiceLabel = (choice: EarChoice): string =>
  choice === 'mix' ? 'Daily mix' : EXERCISES[choice].label
