import { CHORD_TYPES, chordPitches, DEGREE_NAMES, INTERVAL_NAMES, noteName, SCALES } from './music'
import type { IEarItem, IEarRecord } from './practice'

/** Ear training: what is asked, how it sounds, and what is remembered about the answers. */

export type EarExercise =
  | 'degrees'
  | 'melody'
  | 'progressions'
  | 'sing'
  | 'intervals'
  | 'chords'
  | 'scales'
export type Direction = 'up' | 'down' | 'together'

export interface EarItem {
  /** Also what the answer is called. */
  id: string
  /** Semitones above the root. */
  steps: number[]
}

export interface EarLevel {
  label: string
  items: EarItem[]
  /** Which kind of key. Both when left out. */
  mode?: 'major' | 'minor'
  /** How many notes or chords are asked at once. */
  length?: number
  /** Only the lowest note of each chord. */
  bass?: boolean
  /** The note is not played, only named. */
  silent?: boolean
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11]
const MINOR = [0, 2, 3, 5, 7, 8, 10]

/** "1" to "7", with b for lowered ones. */
export const degreeName = (step: number): string =>
  step % 12 === 0 ? '1' : DEGREE_NAMES[((step % 12) + 12) % 12]

const degrees = (steps: number[]): EarItem[] =>
  steps.map((s) => ({ id: degreeName(s), steps: [s] }))
const ALL_DEGREES = degrees(DEGREE_NAMES.map((_, i) => i))
const intervals = (sizes: number[]): EarItem[] =>
  sizes.map((i) => ({ id: INTERVAL_NAMES[i], steps: [0, i] }))
const chords = (ids: string[]): EarItem[] =>
  CHORD_TYPES.filter((t) => ids.includes(t.id)).map((t) => ({ id: t.label, steps: t.intervals }))
const scales = (names: string[]): EarItem[] =>
  SCALES.filter((s) => names.includes(s.name)).map((s) => ({
    id: s.name,
    steps: [...s.intervals, 12]
  }))

/** Chords of a key, each by the semitones from the key's root to its own. */
const KEY_CHORDS: Record<string, number> = {
  I: 0,
  ii: 2,
  iii: 4,
  IV: 5,
  V: 7,
  vi: 9,
  i: 0,
  III: 3,
  iv: 5,
  v: 7,
  VI: 8,
  VII: 10
}
const keyChords = (...ids: string[]): EarItem[] =>
  ids.map((id) => ({ id, steps: [KEY_CHORDS[id]] }))

export const EXERCISES: Record<
  EarExercise,
  {
    label: string
    /** The key is played first. */
    inKey: boolean
    /** Part of first tries that have to be right before the next level makes sense. */
    goal: number
    levels: EarLevel[]
  }
> = {
  degrees: {
    label: 'Notes in a key',
    inKey: true,
    goal: 0.9,
    levels: [
      { label: '1 3 5', items: degrees([0, 4, 7]), mode: 'major' },
      { label: 'Major scale', items: degrees(MAJOR), mode: 'major' },
      { label: 'Minor scale', items: degrees(MINOR), mode: 'minor' },
      { label: 'All 12 notes', items: ALL_DEGREES }
    ]
  },
  melody: {
    label: 'Melodies',
    inKey: true,
    goal: 0.7,
    levels: [
      ...[2, 3, 4, 5].map((length) => ({
        label: `${length} notes`,
        items: degrees(MAJOR),
        mode: 'major' as const,
        length
      })),
      { label: '5 notes, minor', items: degrees(MINOR), mode: 'minor', length: 5 }
    ]
  },
  progressions: {
    label: 'Progressions',
    inKey: true,
    goal: 0.7,
    levels: [
      {
        label: 'Bass notes',
        items: keyChords('I', 'IV', 'V'),
        mode: 'major',
        length: 3,
        bass: true
      },
      { label: 'I IV V', items: keyChords('I', 'IV', 'V'), mode: 'major', length: 3 },
      { label: 'With vi', items: keyChords('I', 'IV', 'V', 'vi'), mode: 'major', length: 4 },
      {
        label: 'With ii and iii',
        items: keyChords('I', 'ii', 'iii', 'IV', 'V', 'vi'),
        mode: 'major',
        length: 4
      },
      {
        label: 'Minor key',
        items: keyChords('i', 'III', 'iv', 'v', 'VI', 'VII'),
        mode: 'minor',
        length: 4
      }
    ]
  },
  sing: {
    label: 'Singing',
    inKey: true,
    goal: 0.9,
    levels: [
      { label: 'Sing it back', items: degrees(MAJOR), mode: 'major' },
      { label: '1 3 5', items: degrees([0, 4, 7]), mode: 'major', silent: true },
      { label: 'Major scale', items: degrees(MAJOR), mode: 'major', silent: true },
      { label: 'Minor scale', items: degrees(MINOR), mode: 'minor', silent: true },
      { label: 'All 12 notes', items: ALL_DEGREES, silent: true }
    ]
  },
  intervals: {
    label: 'Intervals',
    inKey: false,
    goal: 0.9,
    levels: [
      { label: 'Easy', items: intervals([3, 4, 5, 7, 12]) },
      { label: 'Hard', items: intervals([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) }
    ]
  },
  chords: {
    label: 'Chords',
    inKey: false,
    goal: 0.9,
    levels: [
      { label: 'Easy', items: chords(['maj', 'min', '5', '7']) },
      {
        label: 'Hard',
        items: chords(['maj', 'min', '7', 'maj7', 'm7', 'sus2', 'sus4', 'dim', 'aug'])
      }
    ]
  },
  scales: {
    label: 'Scales',
    inKey: false,
    goal: 0.9,
    levels: [
      {
        label: 'Easy',
        items: scales(['Minor pentatonic', 'Major pentatonic', 'Major (Ionian)', 'Minor (Aeolian)'])
      },
      {
        label: 'Hard',
        items: scales([
          'Major (Ionian)',
          'Minor (Aeolian)',
          'Blues',
          'Dorian',
          'Phrygian',
          'Lydian',
          'Mixolydian',
          'Harmonic minor'
        ])
      }
    ]
  }
}

// --- Remembering --------------------------------------------------------------------------------

const RECENT = 10
const DAYS_KEPT = 60
/** A day with fewer questions says too little. */
const MIN_ASKED = 10
/** Slower than this is counting and not hearing. */
const SLOW_MS = 4000
/** A melody has to be right within this many hearings. */
export const MAX_HEARINGS = 3

export interface EarResult {
  level: number
  /** "2026-12-31" */
  day: string
  /** What was played and what the first answer was. No answer when it was given up. */
  answers: { played: string; answered?: string }[]
  right: boolean
  hearings: number
  /** Thinking time. */
  ms?: number
}

/** The record with one more question in it. */
export function addResult(
  record: Pick<IEarRecord, 'items' | 'days'> | undefined,
  result: EarResult
): Pick<IEarRecord, 'items' | 'days'> {
  const items = { ...record?.items }
  for (const { played, answered } of result.answers) {
    const old: IEarItem = items[played] ?? { recent: [], mixed: {} }
    const right = played === answered
    const next: IEarItem = {
      ...old,
      recent: [...old.recent, right ? 1 : 0].slice(-RECENT),
      mixed: { ...old.mixed }
    }
    if (right) {
      // Was it missed before today, then this was the review
      if (old.missedOn && old.missedOn < result.day) delete next.missedOn
      if (result.ms !== undefined) {
        next.ms = Math.round(old.ms === undefined ? result.ms : old.ms * 0.7 + result.ms * 0.3)
      }
    } else {
      next.missedOn = result.day
    }
    if (answered) next.mixed[answered] = (next.mixed[answered] ?? 0) + 1
    items[played] = next
  }

  const days = [...(record?.days ?? [])]
  const index = days.findIndex((d) => d.day === result.day && d.level === result.level)
  const [today] =
    index < 0
      ? [{ day: result.day, level: result.level, asked: 0, right: 0, hearings: 0 }]
      : days.splice(index, 1)
  days.push({
    ...today,
    asked: today.asked + 1,
    right: today.right + (result.right ? 1 : 0),
    hearings: today.hearings + result.hearings
  })
  return { items, days: days.slice(-DAYS_KEPT) }
}

/** The level practiced last. */
export const currentLevel = (exercise: EarExercise, record?: Pick<IEarRecord, 'days'>): number =>
  Math.min(record?.days.at(-1)?.level ?? 0, EXERCISES[exercise].levels.length - 1)

/** Good enough on two practice days in a row to move on. */
export function levelDone(
  exercise: EarExercise,
  level: number,
  record?: Pick<IEarRecord, 'days'>
): boolean {
  const last = (record?.days ?? [])
    .filter((d) => d.level === level && d.asked >= MIN_ASKED)
    .slice(-2)
  return last.length === 2 && last.every((d) => d.right / d.asked >= EXERCISES[exercise].goal)
}

/** How often an item should come up, compared to the others. */
export function itemWeight(item: IEarItem | undefined, day: string): number {
  if (!item || item.recent.length === 0) return 1.5
  const missed = 1 - item.recent.reduce((sum, r) => sum + r, 0) / item.recent.length
  return 1 + missed * 4 + ((item.ms ?? 0) > SLOW_MS ? 1 : 0) + (isDue(item, day) ? 3 : 0)
}

/** Missed on an earlier day and not right since. */
const isDue = (item: IEarItem | undefined, day: string): boolean =>
  !!item?.missedOn && item.missedOn < day

/** The pairs mixed up most, the worst first. */
export function mixUps(
  record: Pick<IEarRecord, 'items'> | undefined
): { played: string; answered: string; times: number }[] {
  return Object.entries(record?.items ?? {})
    .flatMap(([played, item]) =>
      Object.entries(item.mixed)
        .filter(([answered]) => answered !== played)
        .map(([answered, times]) => ({ played, answered, times }))
    )
    .sort((a, b) => b.times - a.times)
}

// --- Questions ----------------------------------------------------------------------------------

export interface EarQuestion {
  exercise: EarExercise
  level: number
  /** In a key: its root between C3 and B3. Otherwise the lowest note. */
  root: number
  minor: boolean
  direction: Direction
  /** Ids of the items, in the order they sound. */
  answer: string[]
  /** In a key: the notes as they sound. */
  pitches: number[]
}

export const levelOf = (q: Pick<EarQuestion, 'exercise' | 'level'>): EarLevel =>
  EXERCISES[q.exercise].levels[q.level]

interface QuestionOptions {
  record?: Pick<IEarRecord, 'items'>
  day: string
  /** So that the same one does not come twice in a row. */
  last?: EarQuestion | null
  /** Any when left out. */
  direction?: Direction
  /** Stays in the key of the last question. */
  sameKey?: boolean
  random?: () => number
}

function pick<T>(options: T[], weight: (option: T) => number, random: () => number): T {
  const weights = options.map(weight)
  let at = random() * weights.reduce((sum, w) => sum + w, 0)
  for (const [i, w] of weights.entries()) {
    at -= w
    if (at < 0) return options[i]
  }
  return options[options.length - 1]
}

const LOWEST = 43
const HIGHEST = 76

export function newQuestion(
  exercise: EarExercise,
  level: number,
  { record, day, last, direction, sameKey, random = Math.random }: QuestionOptions
): EarQuestion {
  const any = <T>(options: T[]): T => pick(options, () => 1, random)
  const { items, mode, length = 1 } = EXERCISES[exercise].levels[level]
  const weight = (item: EarItem): number => itemWeight(record?.items[item.id], day)
  const { inKey } = EXERCISES[exercise]
  const keep = sameKey && last?.exercise === exercise && last.level === level
  const root = keep
    ? last.root
    : inKey
      ? 48 + Math.floor(random() * 12)
      : LOWEST + Math.floor(random() * 21)
  const minor = keep ? last.minor : mode ? mode === 'minor' : random() < 0.5
  const question: EarQuestion = {
    exercise,
    level,
    root,
    minor,
    direction: direction ?? any<Direction>(['up', 'down', 'together']),
    answer: [],
    pitches: []
  }

  if (exercise === 'melody') {
    const notes = items.flatMap((item) =>
      [-12, 0, 12]
        .map((octave) => ({ item, pitch: root + item.steps[0] + octave }))
        .filter((n) => n.pitch >= root - 5 && n.pitch <= root + 12)
    )
    const melody: typeof notes = []
    while (melody.length < length) {
      const before = melody.at(-1)
      const options = before
        ? notes.filter((n) => n.item !== before.item)
        : // Starts on a note of the home chord, like most tunes
          notes.filter((n) => [0, 3, 4, 7].includes(n.item.steps[0]))
      const next = pick(
        options,
        (n) => {
          const leap = before ? Math.abs(n.pitch - before.pitch) : 0
          return weight(n.item) * (leap <= 2 ? 4 : leap <= 4 ? 2 : leap <= 7 ? 1 : 0.2)
        },
        random
      )
      melody.push(next)
    }
    question.answer = melody.map((n) => n.item.id)
    question.pitches = melody.map((n) => n.pitch)
    return question
  }

  if (length > 1) {
    const chosen: EarItem[] = []
    while (chosen.length < length) {
      const home = chosen.length === 0 && random() < 0.5
      const options = items.filter((i) => i !== chosen.at(-1))
      chosen.push(home ? items[0] : pick(options, weight, random))
    }
    question.answer = chosen.map((i) => i.id)
    question.pitches = chosen.map((i) => bassPitch(root + i.steps[0]))
    return question
  }

  const lastId = last?.exercise === exercise ? last.answer[0] : undefined
  const others = items.filter((i) => i.id !== lastId)
  // What was missed on another day comes first
  const due = others.filter((i) => isDue(record?.items[i.id], day))
  const item = pick(due.length > 0 ? due : others, weight, random)
  question.answer = [item.id]
  if (inKey) {
    const places = [-12, 0, 12]
      .map((octave) => root + item.steps[0] + octave)
      .filter((p) => p >= LOWEST && p <= HIGHEST)
    question.pitches = [any(places)]
  }
  return question
}

/** In the range of the lower strings. */
const bassPitch = (pitch: number): number => 40 + ((((pitch - 40) % 12) + 12) % 12)

/** Which answer a played or tapped note is. */
export function answerForPitch(q: EarQuestion, pitch: number): string {
  const step = (((Math.round(pitch) - q.root) % 12) + 12) % 12
  return levelOf(q).items.find((i) => i.steps[0] === step)?.id ?? degreeName(step)
}

/** The note of the key an answer stands for. */
export const answerNote = (q: EarQuestion, id: string): number =>
  (q.root +
    (KEY_CHORDS[id] ??
      Math.max(
        0,
        ALL_DEGREES.findIndex((d) => d.id === id)
      ))) %
  12

export const keyName = (q: EarQuestion): string =>
  `${noteName(q.root)} ${q.minor ? 'minor' : 'major'}`

// --- Sound --------------------------------------------------------------------------------------

export interface SoundStep {
  pitches: number[]
  /** Seconds from the start. */
  at: number
  /** When it is damped. Otherwise it rings out. */
  until?: number
}
export interface EarSound {
  steps: SoundStep[]
  /** When everything was heard, in seconds. */
  length: number
}

const chord = (root: number, minor: boolean): number[] =>
  chordPitches(noteName(root) + (minor ? 'm' : ''))

/** One group of notes after the other, each damped by the next. */
const inTurn = (groups: number[][], gap: number): EarSound => ({
  steps: groups.map((pitches, i) => ({
    pitches,
    at: i * gap,
    until: i < groups.length - 1 ? (i + 1) * gap : undefined
  })),
  length: groups.length * gap
})

/** Four chords that make the ear hear the root as home. */
export function cadence(root: number, minor: boolean): EarSound {
  const sound = inTurn(
    [chord(root, minor), chord(root + 5, minor), chord(root + 7, false), chord(root, minor)],
    0.55
  )
  sound.length += 0.25
  sound.steps[3].until = sound.length
  return sound
}

/** The question itself, or with `id` what a wrong answer would have sounded like. */
export function questionSound(q: EarQuestion, id?: string): EarSound {
  const level = levelOf(q)
  if (q.exercise === 'progressions') {
    const groups = q.answer.map((a, i) =>
      level.bass ? [q.pitches[i]] : chord(answerNote(q, a), a === a.toLowerCase())
    )
    return inTurn(groups, level.bass ? 0.8 : 1.1)
  }
  if (EXERCISES[q.exercise].inKey) {
    return inTurn(
      q.pitches.map((p) => [p]),
      q.pitches.length > 1 ? 0.5 : 0.9
    )
  }
  const steps = level.items.find((i) => i.id === (id ?? q.answer[0]))?.steps ?? []
  const pitches = steps.map((s) => q.root + s)
  if (q.exercise === 'chords' || (q.exercise === 'intervals' && q.direction === 'together')) {
    return { steps: [{ pitches, at: 0 }], length: 1 }
  }
  if (q.exercise === 'intervals' && q.direction === 'down') pitches.reverse()
  return inTurn(
    pitches.map((p) => [p]),
    q.exercise === 'scales' ? 0.42 : 0.6
  )
}

/** One sound after the other. */
export function joinSounds(...sounds: EarSound[]): EarSound {
  const joined: EarSound = { steps: [], length: 0 }
  for (const { steps, length } of sounds) {
    const from = joined.length
    joined.steps.push(
      ...steps.map((s) => ({
        ...s,
        at: s.at + from,
        until: s.until === undefined ? undefined : s.until + from
      }))
    )
    joined.length += length
  }
  return joined
}

export const silence = (seconds: number): EarSound => ({ steps: [], length: seconds })

/** Well known beginnings, as a crutch for the first days with an interval. */
export const INTERVAL_SONGS: Record<string, { up: string; down: string }> = {
  'Minor 2nd': { up: 'the Jaws theme', down: 'Für Elise' },
  'Major 2nd': { up: 'Happy Birthday', down: 'Mary Had a Little Lamb' },
  'Minor 3rd': { up: 'Smoke on the Water', down: 'Hey Jude' },
  'Major 3rd': { up: 'When the Saints Go Marching In', down: 'Summertime' },
  'Perfect 4th': { up: 'Here Comes the Bride', down: 'Eine kleine Nachtmusik' },
  Tritone: { up: 'Maria (West Side Story)', down: 'the Black Sabbath riff' },
  'Perfect 5th': { up: 'the Star Wars theme', down: 'The Flintstones' },
  'Minor 6th': { up: 'The Entertainer', down: 'the Love Story theme' },
  'Major 6th': {
    up: 'My Bonnie Lies over the Ocean',
    down: 'Nobody Knows the Trouble I’ve Seen'
  },
  'Minor 7th': { up: 'Somewhere (West Side Story)', down: 'Watermelon Man' },
  'Major 7th': { up: 'the chorus of Take On Me', down: 'I Love You (Cole Porter)' },
  Octave: { up: 'Over the Rainbow', down: 'Willow Weep for Me' }
}
