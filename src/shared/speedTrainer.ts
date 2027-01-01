export interface ISpeedTrainer {
  /** Percent of the song's speed. */
  from: number
  step: number
  to: number
  /** Repeats at each speed. */
  every: number
}

export const DEFAULT_TRAINER: ISpeedTrainer = { from: 60, step: 5, to: 100, every: 3 }

/** The speed for the next round, in percent, after this many finished repeats. */
export function trainerSpeed(trainer: ISpeedTrainer, repeats: number): number {
  const steps = Math.floor(repeats / Math.max(1, trainer.every))
  const speed = trainer.from + steps * Math.max(1, trainer.step)
  return trainer.from > trainer.to ? trainer.to : Math.min(trainer.to, speed)
}
