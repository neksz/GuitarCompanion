import React, { useEffect, useRef, useState } from 'react'
import { NOTE_NAMES, noteName } from '../../../../shared/music'
import { Fretboard, type FretMark } from '../../components/Fretboard'
import { playPitches } from '../../services/guitarSound'
import { Chips, TuningPicker } from './Pickers'
import { ToolSplit } from './ToolSplit'
import { useToolTuning } from './toolTuning'

interface Spot {
  string: number
  fret: number
}

const FRETS = 12
const randomSpot = (strings: number, last?: Spot): Spot => {
  for (;;) {
    const spot = {
      string: Math.floor(Math.random() * strings),
      fret: Math.floor(Math.random() * (FRETS + 1))
    }
    if (spot.string !== last?.string || spot.fret !== last.fret) return spot
  }
}

type Mode = 'name' | 'find'

const Quiz: React.FC<{ tuning: number[]; mode: Mode }> = ({ tuning, mode }) => {
  const [spot, setSpot] = useState(() => randomSpot(tuning.length))
  const [wrong, setWrong] = useState<Spot[]>([])
  const [wrongNames, setWrongNames] = useState<number[]>([])
  const [done, setDone] = useState(false)
  const [score, setScore] = useState({ right: 0, asked: 0 })
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const pitch = tuning[spot.string] + spot.fret
  const note = pitch % 12

  const next = (): void => {
    clearTimeout(timer.current)
    setSpot((s) => randomSpot(tuning.length, s))
    setWrong([])
    setWrongNames([])
    setDone(false)
  }

  /** Only the first try counts. */
  const answer = (right: boolean): void => {
    const first = wrong.length + wrongNames.length === 0
    if (first) setScore((s) => ({ right: s.right + (right ? 1 : 0), asked: s.asked + 1 }))
    if (!right) return
    setDone(true)
    playPitches([pitch])
    timer.current = setTimeout(next, 1100)
  }

  const marks: FretMark[] = wrong.map((w) => ({
    ...w,
    tone: 'bad',
    label: noteName(tuning[w.string] + w.fret)
  }))
  if (mode === 'name' || done) {
    marks.push({ ...spot, tone: done ? 'good' : 'root', label: done ? noteName(pitch) : '?' })
  }

  return (
    <>
      <div className="quiz-head" aria-live="polite">
        <h2>
          {mode === 'name'
            ? 'Which note is this?'
            : `Find ${noteName(pitch)} on string ${tuning.length - spot.string}`}
        </h2>
        <span>
          {score.right} of {score.asked} right at first try
        </span>
      </div>
      <Fretboard
        tuning={tuning}
        frets={FRETS}
        marks={marks}
        label="Fretboard"
        focusFret={mode === 'name' || done ? spot.fret : undefined}
        onTap={
          mode === 'find'
            ? (string, fret) => {
                if (done) return
                // The same note an octave higher on the string is just as right
                const right = string === spot.string && (tuning[string] + fret) % 12 === note
                if (right) setSpot({ string, fret })
                else setWrong((w) => [...w, { string, fret }])
                answer(right)
              }
            : undefined
        }
      />
      {mode === 'name' && (
        <div className="answer-grid notes">
          {NOTE_NAMES.map((name, i) => (
            <button
              key={name}
              type="button"
              className={`answer ${done && i === note ? 'good' : ''} ${wrongNames.includes(i) ? 'bad' : ''}`}
              disabled={done || wrongNames.includes(i)}
              onClick={() => {
                if (i !== note) setWrongNames((w) => [...w, i])
                answer(i === note)
              }}
            >
              {name}
            </button>
          ))}
        </div>
      )}
    </>
  )
}

export const NoteQuiz: React.FC = () => {
  const tuning = useToolTuning((s) => s.pitches)
  const [mode, setMode] = useState<Mode>('name')
  return (
    <ToolSplit
      controls={
        <>
          <Chips
            label="Kind of question"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'name', label: 'Name the note' },
              { value: 'find', label: 'Find the note' }
            ]}
          />
          <TuningPicker />
        </>
      }
    >
      <Quiz key={`${mode} ${tuning.join()}`} tuning={tuning} mode={mode} />
    </ToolSplit>
  )
}
