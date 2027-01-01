import React, { useEffect, useEffectEvent, useRef, useState } from 'react'
import { ArrowRight, Delete, Headphones, Square, Volume2 } from 'lucide-react'
import {
  answerForPitch,
  answerNote,
  cadence,
  EXERCISES,
  INTERVAL_SONGS,
  joinSounds,
  keyName,
  levelOf,
  MAX_HEARINGS,
  newQuestion,
  questionSound,
  silence,
  type EarExercise,
  type EarQuestion,
  type EarSound
} from '../../../../../shared/ear'
import { noteName } from '../../../../../shared/music'
import { Fretboard, type FretMark } from '../../../components/Fretboard'
import { playPitch, playSteps, startDrone, type Voice } from '../../../services/guitarSound'
import { openMicrophone, type Microphone } from '../../../services/microphone'
import { recordingError } from '../../../services/recorder'
import { useToolTuning } from '../toolTuning'
import { earRecord, saveResult, today } from './earRecords'
import { pickVoice, useEarSettings } from './earSettings'
import { PitchListener } from './PitchListener'

const FRETS = 12
/** The ear loses the key after about this long. */
const KEY_LASTS_MS = 5000
const ROUND = 20

interface Round {
  question: EarQuestion
  voice: Voice
  /** What was entered, one for each note or chord asked. */
  slots: (string | null)[]
  /** Which of them are known to be right. */
  kept: boolean[]
  /** Single answers that were wrong. */
  wrong: string[]
  wrongSpots: { string: number; fret: number }[]
  tries: number
  hearings: number
  hint: boolean
  state: 'asking' | 'right' | 'shown'
}

const wantsText = (q: EarQuestion): string => {
  const level = levelOf(q)
  switch (q.exercise) {
    case 'degrees':
      return 'Which note of the key?'
    case 'melody':
      return 'Which notes, one by one?'
    case 'progressions':
      return level.bass ? 'Which bass notes?' : 'Which chords?'
    case 'sing':
      return level.silent ? `Sing ${q.answer[0]}` : 'Sing the note you heard'
    default:
      return 'What was that?'
  }
}

/** Asks one question after the other until stopped. */
export const EarQuiz: React.FC<{
  exercises: EarExercise[]
  levelFor: (exercise: EarExercise) => number
  onStop: () => void
  onListen: () => void
}> = ({ exercises, levelFor, onStop, onListen }) => {
  const { answerWith, keyFrom, direction, sound } = useEarSettings()
  const tuning = useToolTuning((s) => s.pitches)
  const [round, setRound] = useState<Round | null>(null)
  const [playing, setPlaying] = useState(true)
  const [score, setScore] = useState({ right: 0, asked: 0 })
  const [mic, setMic] = useState<Microphone | null>(null)
  const [micError, setMicError] = useState('')
  const stopSound = useRef<() => void>(undefined)
  /** When the question was heard to the end. */
  const heardAt = useRef(0)
  const asked = useRef<Partial<Record<EarExercise, number>>>({})

  const answerKind = (q: EarQuestion): 'buttons' | 'neck' | 'mic' =>
    q.exercise === 'sing' ? 'mic' : EXERCISES[q.exercise].inKey ? answerWith : 'buttons'

  const play = (
    { question, voice }: Pick<Round, 'question' | 'voice'>,
    options: { withKey?: boolean; insteadOf?: string; after?: number; reveal?: boolean } = {}
  ): void => {
    const parts: EarSound[] = [silence(options.after ?? 0)]
    if (options.withKey && EXERCISES[question.exercise].inKey) {
      // A drone sounds on its own and only needs a moment to sink in
      parts.push(keyFrom === 'drone' ? silence(1.6) : cadence(question.root, question.minor))
    }
    if (!levelOf(question).silent || options.reveal) {
      parts.push(questionSound(question, options.insteadOf))
    }
    const { steps, length } = joinSounds(...parts)
    if (answerKind(question) === 'mic' && steps.length > 0) {
      // Or the microphone would hear it ring
      steps[steps.length - 1].until ??= length
    }
    setPlaying(true)
    stopSound.current = playSteps(steps, {
      length,
      voice,
      onEnd: () => {
        heardAt.current = performance.now()
        setPlaying(false)
      }
    })
  }

  const ask = (): void => {
    const last = round?.question
    // Different kinds of questions mixed are learned better than one after the other
    const others = exercises.filter((e) => exercises.length === 1 || e !== last?.exercise)
    // Whatever came up least, so that none takes over
    const times = (e: EarExercise): number => asked.current[e] ?? 0
    const least = Math.min(...others.map(times))
    const rare = others.filter((e) => times(e) === least)
    const exercise = rare[Math.floor(Math.random() * rare.length)]
    asked.current[exercise] = times(exercise) + 1
    const question = newQuestion(exercise, levelFor(exercise), {
      record: earRecord(exercise),
      day: today(),
      last,
      direction: direction === 'any' ? undefined : direction
    })
    const next: Round = {
      question,
      voice: pickVoice(sound),
      slots: question.answer.map(() => null),
      kept: question.answer.map(() => false),
      wrong: [],
      wrongSpots: [],
      tries: 0,
      hearings: 1,
      hint: false,
      state: 'asking'
    }
    setRound(next)
    play(next, { withKey: true })
  }

  /** Only the first try counts. */
  const save = (r: Round, slots: Round['slots']): void => {
    if (r.tries > 0) return
    const { question, hearings } = r
    const all = slots.every((s, i) => s === question.answer[i])
    const single = slots.length === 1
    const right = all && (single || hearings <= MAX_HEARINGS)
    const timed = single && answerKind(question) !== 'mic'
    setScore((s) => ({ right: s.right + (right ? 1 : 0), asked: s.asked + 1 }))
    void saveResult(question.exercise, {
      level: question.level,
      day: today(),
      answers: question.answer.map((played, i) => ({ played, answered: slots[i] ?? undefined })),
      right,
      hearings,
      ms: timed ? (playing ? 0 : performance.now() - heardAt.current) : undefined
    })
  }

  const enter = (id: string, spot?: { string: number; fret: number }): void => {
    if (!round || round.state !== 'asking') return
    const { question } = round
    const slots = [...round.slots]
    slots[slots.indexOf(null)] = id
    if (slots.includes(null)) {
      setRound({ ...round, slots })
      return
    }
    save(round, slots)
    const kept = slots.map((s, i) => s === question.answer[i])
    const tries = round.tries + 1
    if (kept.every(Boolean)) {
      setRound({ ...round, slots, kept, tries, state: 'right' })
      // Sung first, then checked by ear
      if (question.exercise === 'sing') play(round, { reveal: true })
      return
    }
    const { inKey } = EXERCISES[question.exercise]
    setRound({
      ...round,
      slots: slots.map((s, i) => (kept[i] ? s : null)),
      kept,
      tries,
      wrong: slots.length === 1 ? [...round.wrong, id] : [],
      wrongSpots: slots.length === 1 && spot ? [...round.wrongSpots, spot] : [],
      hearings: round.hearings + (inKey ? 1 : 0)
    })
    // In a key, the key again. Otherwise the mistaken one: next to the right one it teaches most
    if (inKey) play(round, { withKey: true, after: spot ? 0.8 : 0.2 })
    else play(round, { insteadOf: id })
  }

  const undo = (): void => {
    if (!round) return
    const index = round.slots.findLastIndex((s, i) => s !== null && !round.kept[i])
    if (index < 0) return
    setRound({ ...round, slots: round.slots.map((s, i) => (i === index ? null : s)) })
  }

  const again = (): void => {
    if (!round) return
    const forgotten = !playing && performance.now() - heardAt.current > KEY_LASTS_MS
    if (round.state === 'asking') setRound({ ...round, hearings: round.hearings + 1 })
    const silent = levelOf(round.question).silent && round.state === 'asking'
    play(round, { withKey: forgotten || silent, reveal: round.state !== 'asking' })
  }

  const show = (): void => {
    if (!round) return
    save(round, round.slots)
    const { answer } = round.question
    setRound({ ...round, slots: answer, kept: answer.map(() => true), state: 'shown' })
    play(round, { reveal: true })
  }

  const start = useEffectEvent(ask)
  useEffect(() => {
    const timer = setTimeout(() => start(), 0)
    return () => {
      clearTimeout(timer)
      stopSound.current?.()
    }
  }, [])

  const kind = round && answerKind(round.question)
  const needsMic = exercises.some(
    (e) => e === 'sing' || (answerWith === 'mic' && EXERCISES[e].inKey)
  )
  useEffect(() => {
    if (!needsMic) return
    let closed = false
    let opened: Microphone | undefined
    openMicrophone().then(
      (m) => {
        if (closed) return m.close()
        opened = m
        setMic(m)
      },
      (err) => !closed && setMicError(recordingError(err))
    )
    return () => {
      closed = true
      opened?.close()
      setMic(null)
    }
  }, [needsMic])

  const droneOn =
    round &&
    keyFrom === 'drone' &&
    EXERCISES[round.question.exercise].inKey &&
    // The microphone would hear the drone and not the player
    (kind !== 'mic' || (playing && round.state === 'asking'))
  const droneRoot = droneOn ? round.question.root % 12 : null
  useEffect(() => (droneRoot === null ? undefined : startDrone(droneRoot)), [droneRoot])

  // With both hands on the guitar there is none left for a button
  const handsFree = kind === 'mic' && round?.state === 'right' && !playing
  useEffect(() => {
    if (!handsFree) return
    const timer = setTimeout(() => start(), 1200)
    return () => clearTimeout(timer)
  }, [handsFree])
  const settled = kind === 'mic' && round?.state === 'right' && round.question.exercise !== 'sing'

  if (!round) return null
  const { question, slots, kept, wrong, state } = round
  const { inKey } = EXERCISES[question.exercise]
  const level = levelOf(question)
  const asking = state === 'asking'
  const many = slots.length > 1
  const song = INTERVAL_SONGS[question.answer[0]]
  const spotsOf = (note: number, mark: Omit<FretMark, 'string' | 'fret'>): FretMark[] =>
    tuning.flatMap((open, string) =>
      Array.from({ length: FRETS + 1 }, (_, fret) => fret)
        .filter((fret) => (open + fret) % 12 === note)
        .map((fret) => ({ string, fret, ...mark }))
    )
  const marks = (): FretMark[] => {
    const home = spotsOf(question.root % 12, {
      tone: 'root',
      label: question.exercise === 'progressions' ? level.items[0].id : '1'
    })
    const found = asking
      ? round.wrongSpots.map((s, i) => ({ ...s, tone: 'bad' as const, label: wrong[i] }))
      : [...new Set(question.answer)].flatMap((id) =>
          spotsOf(answerNote(question, id), { tone: 'good', label: id })
        )
    // One mark for each spot, the later ones on top
    return [...new Map([...home, ...found].map((m) => [`${m.string}-${m.fret}`, m])).values()]
  }

  return (
    <>
      <div className="quiz-head" aria-live="polite">
        <h2>
          {asking
            ? round.tries === 0
              ? wantsText(question)
              : many
                ? 'Not quite. Fill in the rest'
                : `Not ${wrong.at(-1)}`
            : question.answer.join('  ')}
          {!asking && inKey && (
            <small>
              {' '}
              {question.answer.map((id) => noteName(answerNote(question, id))).join(' ')}
            </small>
          )}
        </h2>
        <span>
          {inKey && `${keyName(question)}. `}
          {score.right} of {score.asked} right
          {many ? ` at first, within ${MAX_HEARINGS} hearings` : ' at first try'}
        </span>
      </div>

      {many && (
        <div className="ear-slots">
          {slots.map((slot, i) => (
            <span key={i} className={kept[i] ? 'good' : slot ? 'filled' : ''}>
              {slot ?? '?'}
            </span>
          ))}
        </div>
      )}

      <div className="tool-actions">
        {!asking && (
          <button type="button" className="btn btn-primary" onClick={ask} autoFocus>
            Next <ArrowRight size={16} />
          </button>
        )}
        <button type="button" className="btn btn-quiet" onClick={again}>
          <Volume2 size={16} /> Play again
        </button>
        {asking && inKey && !level.silent && (
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => {
              setRound({ ...round, hearings: round.hearings + 1 })
              play(round, { withKey: true })
            }}
          >
            Hear the key
          </button>
        )}
        {asking && many && (
          <button
            type="button"
            className="btn btn-quiet"
            disabled={!slots.some((s, i) => s !== null && !kept[i])}
            onClick={undo}
          >
            <Delete size={16} /> Undo
          </button>
        )}
        {asking &&
          question.exercise === 'intervals' &&
          question.direction !== 'together' &&
          !round.hint && (
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => setRound({ ...round, hint: true })}
            >
              Song hint
            </button>
          )}
        {asking && (
          <button type="button" className="btn btn-quiet" onClick={show}>
            Show answer
          </button>
        )}
        <button type="button" className="btn btn-quiet" onClick={onStop}>
          <Square size={16} /> Stop
        </button>
      </div>

      {asking && round.hint && question.direction !== 'together' && (
        <p className="panel-hint">Starts like {song[question.direction]}.</p>
      )}
      {asking && wrong.length > 0 && !inKey && (
        <p className="panel-hint">That was the one you picked. Play the question again.</p>
      )}

      {kind === 'mic' &&
        (micError ? (
          <p className="tool-wrong">{micError}</p>
        ) : (
          <PitchListener
            // A new question starts with an empty line
            key={`${question.root}-${question.pitches.join()}`}
            mic={mic}
            active={!playing && asking}
            holdMs={question.exercise === 'sing' ? 600 : 240}
            waitMs={keyFrom === 'drone' ? 900 : 300}
            target={question.exercise === 'sing' ? question.pitches[0] : undefined}
            onNote={(pitch) => enter(answerForPitch(question, pitch))}
          />
        ))}
      {settled && <p className="panel-hint">The next one comes by itself.</p>}

      {kind === 'neck' && (
        <Fretboard
          tuning={tuning}
          frets={FRETS}
          marks={marks()}
          label="Answer on the neck"
          onTap={(string, fret) => {
            if (!asking) return
            stopSound.current?.()
            playPitch(tuning[string] + fret, 0, 0.6, round.voice)
            // Cut short, so its end never came
            if (playing) {
              heardAt.current = performance.now()
              setPlaying(false)
            }
            enter(answerForPitch(question, tuning[string] + fret), { string, fret })
          }}
        />
      )}

      {(kind === 'buttons' || (kind === 'mic' && micError !== '')) &&
        question.exercise !== 'sing' && (
          <div className={`answer-grid ${inKey ? 'notes' : ''}`}>
            {level.items.map(({ id }) => (
              <button
                key={id}
                type="button"
                className={`answer ${!asking && question.answer.includes(id) ? 'good' : ''} ${wrong.includes(id) ? 'bad' : ''}`}
                disabled={!asking || wrong.includes(id)}
                onClick={() => enter(id)}
              >
                {id}
              </button>
            ))}
          </div>
        )}

      {!asking && score.asked > 0 && score.asked % ROUND === 0 && (
        <div className="ear-note">
          <p>
            That was {score.asked} questions. Listening to examples now, without answering, helps
            them settle.
          </p>
          <button type="button" className="btn btn-quiet btn-small" onClick={onListen}>
            <Headphones size={16} /> Just listen
          </button>
        </div>
      )}
    </>
  )
}
