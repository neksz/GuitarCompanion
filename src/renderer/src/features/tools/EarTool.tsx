import React, { useEffect, useState } from 'react'
import { Headphones, Volume2 } from 'lucide-react'
import { currentLevel, EXERCISES, levelDone, type EarExercise } from '../../../../shared/ear'
import { useNavigation } from '../../services/navigation'
import { useRecords } from '../../services/practiceStore'
import { choiceLabel, type EarChoice } from './ear/earChoice'
import { EarExercises } from './ear/EarExercises'
import { EarHelp } from './ear/EarHelp'
import { EarListen } from './ear/EarListen'
import { EarProgress } from './ear/EarProgress'
import { EarQuiz } from './ear/EarQuiz'
import { EarSetup } from './ear/EarSetup'
import { useEarSettings } from './ear/earSettings'
import { Chips } from './Pickers'
import { ToolSplit } from './ToolSplit'

const MIX: EarExercise[] = ['degrees', 'melody', 'progressions', 'intervals', 'chords']

export const EarTool: React.FC = () => {
  const [choice, setChoice] = useState<EarChoice>('degrees')
  /** Phones show the list first and then one exercise. Wider screens show both. */
  const [opened, setOpened] = useState(false)
  const [chosen, setChosen] = useState<Partial<Record<EarExercise, number>>>({})
  const [screen, setScreen] = useState<'start' | 'quiz' | 'listen'>('start')
  const settings = useEarSettings()
  const records = useRecords('ear')

  const recordOf = (e: EarExercise): (typeof records)[number] | undefined =>
    records.find((r) => r.exercise === e)
  const levelFor = (e: EarExercise): number => chosen[e] ?? currentLevel(e, recordOf(e))

  const exercise = choice === 'mix' ? null : choice
  const exercises = exercise
    ? [exercise]
    : settings.answerWith === 'mic'
      ? [...MIX, 'sing' as const]
      : MIX
  const level = exercise ? levelFor(exercise) : 0
  const record = exercise ? recordOf(exercise) : undefined
  const levels = exercise ? EXERCISES[exercise].levels : []
  const inKey = exercises.some((e) => EXERCISES[e].inKey)
  const ready = exercise && level + 1 < levels.length && levelDone(exercise, level, record)
  const setLevel = (l: number): void => {
    if (exercise) setChosen({ ...chosen, [exercise]: l })
    setScreen('start')
  }

  useEffect(() => {
    if (!opened) return
    const back = (): void => (screen === 'start' ? setOpened(false) : setScreen('start'))
    useNavigation.setState({ inner: { title: choiceLabel(choice), back } })
    return () => useNavigation.setState({ inner: null })
  }, [opened, choice, screen])

  return (
    <ToolSplit
      className={`ear ${opened ? 'opened' : ''} ${screen === 'start' ? '' : 'practising'}`}
      controls={
        <EarExercises
          value={choice}
          records={records}
          onChange={(c) => {
            setChoice(c)
            setScreen('start')
            setOpened(true)
          }}
        />
      }
    >
      <div className="ear-top">
        {exercise && (
          <Chips
            label="Level"
            value={level}
            onChange={setLevel}
            options={levels.map((l, value) => ({ value, label: l.label }))}
          />
        )}
        <EarHelp exercise={choice} title={choiceLabel(choice)} />
      </div>

      {screen === 'quiz' && (
        <EarQuiz
          key={`${choice}-${level}`}
          exercises={exercises}
          levelFor={levelFor}
          onStop={() => setScreen('start')}
          onListen={() => setScreen('listen')}
        />
      )}
      {screen === 'listen' && (
        <EarListen
          key={`${choice}-${level}`}
          exercises={exercises}
          levelFor={levelFor}
          onEnd={() => setScreen('start')}
        />
      )}
      {screen === 'start' && (
        <>
          <EarSetup
            answers={inKey && choice !== 'sing'}
            inKey={inKey}
            intervals={exercises.includes('intervals')}
          />
          <div className="tool-actions">
            <button type="button" className="btn btn-primary" onClick={() => setScreen('quiz')}>
              <Volume2 size={16} /> Start
            </button>
            <button type="button" className="btn btn-quiet" onClick={() => setScreen('listen')}>
              <Headphones size={16} /> Just listen
            </button>
          </div>
          {ready && (
            <div className="ear-note">
              <p>
                You were good at this level on your last two days. You are ready for the next one.
              </p>
              <button
                type="button"
                className="btn btn-quiet btn-small"
                onClick={() => setLevel(level + 1)}
              >
                Go to {levels[level + 1].label}
              </button>
            </div>
          )}
          {exercise && record && record.days.length > 0 && (
            <EarProgress exercise={exercise} level={level} record={record} />
          )}
        </>
      )}
    </ToolSplit>
  )
}
