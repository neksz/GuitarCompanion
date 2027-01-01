import React, { useEffect, useEffectEvent, useState } from 'react'
import { Square } from 'lucide-react'
import {
  cadence,
  EXERCISES,
  joinSounds,
  keyName,
  newQuestion,
  questionSound,
  type EarExercise,
  type EarQuestion
} from '../../../../../shared/ear'
import { playSteps } from '../../../services/guitarSound'
import { earRecord, today } from './earRecords'
import { pickVoice, useEarSettings } from './earSettings'

const EXAMPLES = 20
const PER_KEY = 5

/** Plays examples with their names. Learning goes on without having to answer. */
export const EarListen: React.FC<{
  exercises: EarExercise[]
  levelFor: (exercise: EarExercise) => number
  onEnd: () => void
}> = ({ exercises, levelFor, onEnd }) => {
  const { direction, sound } = useEarSettings()
  const [shown, setShown] = useState<{ question: EarQuestion; number: number } | null>(null)
  const end = useEffectEvent(onEnd)

  const next = useEffectEvent((last: EarQuestion | null, number: number): EarQuestion => {
    const fresh = (number - 1) % PER_KEY === 0 || !last
    const exercise = fresh ? exercises[Math.floor(Math.random() * exercises.length)] : last.exercise
    const question = newQuestion(exercise, levelFor(exercise), {
      record: earRecord(exercise),
      day: today(),
      last,
      direction: direction === 'any' ? undefined : direction,
      sameKey: !fresh
    })
    setShown({ question, number })
    return question
  })
  const play = useEffectEvent((question: EarQuestion, withKey: boolean, done: () => void) => {
    const heard = questionSound(question)
    const { steps, length } =
      withKey && EXERCISES[question.exercise].inKey
        ? joinSounds(cadence(question.root, question.minor), heard)
        : heard
    return playSteps(steps, { length, voice: pickVoice(sound), onEnd: done })
  })

  useEffect(() => {
    let last: EarQuestion | null = null
    let number = 0
    let stop = (): void => {}
    let timer: ReturnType<typeof setTimeout> | undefined
    const step = (): void => {
      if (number === EXAMPLES) return end()
      number++
      last = next(last, number)
      stop = play(last, (number - 1) % PER_KEY === 0, () => {
        timer = setTimeout(step, 900)
      })
    }
    timer = setTimeout(step, 0)
    return () => {
      clearTimeout(timer)
      stop()
    }
  }, [])

  return (
    <>
      <div className="quiz-head" aria-live="polite">
        <h2>{shown ? shown.question.answer.join('  ') : 'Just listen'}</h2>
        {shown && (
          <span>
            {EXERCISES[shown.question.exercise].inKey && `${keyName(shown.question)}, `}
            {shown.number} of {EXAMPLES}
          </span>
        )}
      </div>
      <p className="panel-hint">Nothing to answer. Connect each name with what you hear.</p>
      <button type="button" className="btn btn-quiet" onClick={onEnd}>
        <Square size={16} /> Stop
      </button>
    </>
  )
}
