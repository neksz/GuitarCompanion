import React, { useEffect, useRef, useState } from 'react'
import { ArrowRight, Volume2 } from 'lucide-react'
import { CHORD_TYPES, INTERVAL_NAMES, SCALES } from '../../../../shared/music'
import { playPitches } from '../../services/guitarSound'
import { Chips } from './Pickers'

type Kind = 'intervals' | 'chords' | 'scales'
interface Item {
  name: string
  notes: number[]
}

const pickChords = (ids: string[]): Item[] =>
  CHORD_TYPES.filter((t) => ids.includes(t.id)).map((t) => ({ name: t.label, notes: t.intervals }))
const pickScales = (names: string[]): Item[] =>
  SCALES.filter((s) => names.includes(s.name)).map((s) => ({
    name: s.name,
    notes: [...s.intervals, 12]
  }))
const pickIntervals = (steps: number[]): Item[] =>
  steps.map((i) => ({ name: INTERVAL_NAMES[i], notes: [0, i] }))

const LEVELS: Record<Kind, [Item[], Item[]]> = {
  intervals: [
    pickIntervals([3, 4, 5, 7, 12]),
    pickIntervals([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
  ],
  chords: [
    pickChords(['maj', 'min', '5', '7']),
    pickChords(['maj', 'min', '7', 'maj7', 'm7', 'sus2', 'sus4', 'dim', 'aug'])
  ],
  scales: [
    pickScales(['Minor pentatonic', 'Major pentatonic', 'Major (Ionian)', 'Minor (Aeolian)']),
    pickScales([
      'Major (Ionian)',
      'Minor (Aeolian)',
      'Blues',
      'Dorian',
      'Phrygian',
      'Lydian',
      'Mixolydian',
      'Harmonic minor'
    ])
  ]
}

interface Question {
  item: Item
  root: number
  /** Intervals: both notes at once instead of one after the other. */
  together: boolean
}

const newQuestion = (items: Item[], last?: Question): Question => {
  const others = items.filter((i) => i.name !== last?.item.name)
  return {
    item: others[Math.floor(Math.random() * others.length)],
    root: 48 + Math.floor(Math.random() * 12),
    together: Math.random() < 0.3
  }
}

export const EarTool: React.FC = () => {
  const [kind, setKind] = useState<Kind>('intervals')
  const [level, setLevel] = useState(0)
  const [question, setQuestion] = useState<Question | null>(null)
  const [wrong, setWrong] = useState<string[]>([])
  const [done, setDone] = useState(false)
  const [score, setScore] = useState({ right: 0, asked: 0 })
  const stop = useRef<() => void>(undefined)
  useEffect(() => () => stop.current?.(), [])

  const items = LEVELS[kind][level]

  const play = (q: Question, notes = q.item.notes): void => {
    stop.current?.()
    const gap = kind === 'chords' || (kind === 'intervals' && q.together) ? 0.02 : 0.42
    stop.current = playPitches(
      notes.map((n) => q.root + n),
      gap
    )
  }
  const ask = (): void => {
    const next = newQuestion(items, question ?? undefined)
    setQuestion(next)
    setWrong([])
    setDone(false)
    play(next)
  }
  const restart = (): void => {
    stop.current?.()
    setQuestion(null)
    setWrong([])
    setDone(false)
    setScore({ right: 0, asked: 0 })
  }
  const answer = (item: Item): void => {
    if (!question) return
    const right = item.name === question.item.name
    if (wrong.length === 0) {
      setScore((s) => ({ right: s.right + (right ? 1 : 0), asked: s.asked + 1 }))
    }
    if (right) setDone(true)
    else {
      setWrong((w) => [...w, item.name])
      // Hearing the mistaken one next to the right one is where the learning happens
      play(question, item.notes)
    }
  }

  return (
    <>
      <div className="tool-actions">
        <Chips
          label="What to recognize"
          value={kind}
          onChange={(k) => {
            setKind(k)
            restart()
          }}
          options={[
            { value: 'intervals', label: 'Intervals' },
            { value: 'chords', label: 'Chords' },
            { value: 'scales', label: 'Scales' }
          ]}
        />
        <Chips
          label="Difficulty"
          value={level}
          onChange={(l) => {
            setLevel(l)
            restart()
          }}
          options={[
            { value: 0, label: 'Easy' },
            { value: 1, label: 'Hard' }
          ]}
        />
      </div>
      {!question ? (
        <button type="button" className="btn btn-primary" onClick={ask}>
          <Volume2 size={16} /> Start
        </button>
      ) : (
        <>
          <div className="quiz-head" aria-live="polite">
            <h2>
              {done ? question.item.name : wrong.length > 0 ? 'Not that one' : 'What was that?'}
            </h2>
            <span>
              {score.right} of {score.asked} right at first try
            </span>
          </div>
          <div className="tool-actions">
            <button type="button" className="btn btn-quiet" onClick={() => play(question)}>
              <Volume2 size={16} /> Play again
            </button>
            {done && (
              <button type="button" className="btn btn-primary" onClick={ask} autoFocus>
                Next <ArrowRight size={16} />
              </button>
            )}
          </div>
          <div className="answer-grid">
            {items.map((item) => (
              <button
                key={item.name}
                type="button"
                className={`answer ${done && item.name === question.item.name ? 'good' : ''} ${wrong.includes(item.name) ? 'bad' : ''}`}
                disabled={done || wrong.includes(item.name)}
                onClick={() => answer(item)}
              >
                {item.name}
              </button>
            ))}
          </div>
          {wrong.length > 0 && !done && (
            <p className="panel-hint">That was the one you picked. Play the question again.</p>
          )}
        </>
      )}
    </>
  )
}
