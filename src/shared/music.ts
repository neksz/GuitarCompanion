/** Everything here counts in semitones. Pitches are MIDI numbers, so 40 is the low E string. */

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const

const mod12 = (n: number): number => ((n % 12) + 12) % 12

export const noteName = (pitch: number): string => NOTE_NAMES[mod12(pitch)]
/** "E2". Middle C is C4. */
export const pitchName = (pitch: number): string =>
  `${noteName(pitch)}${Math.floor(pitch / 12) - 1}`
export const pitchToHz = (pitch: number): number => 440 * 2 ** ((pitch - 69) / 12)

export const STANDARD_TUNING = [40, 45, 50, 55, 59, 64]

/** Low string to high string. */
export const TUNINGS: { name: string; pitches: number[] }[] = [
  { name: 'Standard', pitches: STANDARD_TUNING },
  { name: 'Drop D', pitches: [38, 45, 50, 55, 59, 64] },
  { name: 'Half-Step Down', pitches: [39, 44, 49, 54, 58, 63] },
  { name: 'D Standard', pitches: [38, 43, 48, 53, 57, 62] },
  { name: 'Drop C#', pitches: [37, 44, 49, 54, 58, 63] },
  { name: 'Drop C', pitches: [36, 43, 48, 53, 57, 62] },
  { name: 'C# Standard', pitches: [37, 42, 47, 52, 56, 61] },
  { name: 'C Standard', pitches: [36, 41, 46, 51, 55, 60] },
  { name: 'Drop B', pitches: [35, 42, 47, 52, 56, 61] },
  { name: 'Drop A#', pitches: [34, 41, 46, 51, 55, 60] },
  { name: 'B Standard', pitches: [35, 40, 45, 50, 54, 59] },
  { name: 'Drop A', pitches: [33, 40, 45, 50, 54, 59] },
  { name: 'DADGAD', pitches: [38, 45, 50, 55, 57, 62] },
  { name: 'Open D', pitches: [38, 45, 50, 54, 57, 62] },
  { name: 'Open E', pitches: [40, 47, 52, 56, 59, 64] },
  { name: 'Open G', pitches: [38, 43, 50, 55, 59, 62] },
  { name: 'Open A', pitches: [40, 45, 52, 57, 61, 64] },
  { name: 'Open C', pitches: [36, 43, 48, 55, 60, 64] },
  { name: '7-String Standard', pitches: [35, 40, 45, 50, 55, 59, 64] },
  { name: 'Bass', pitches: [28, 33, 38, 43] },
  { name: 'Ukulele', pitches: [67, 60, 64, 69] }
]

const FLATS: Record<string, string> = { DB: 'C#', EB: 'D#', GB: 'F#', AB: 'G#', BB: 'A#' }
const ALIASES: Record<string, string> = {
  'e standard': 'standard',
  'standard tuning': 'standard',
  'eb standard': 'half-step down',
  'd# standard': 'half-step down',
  'half step down': 'half-step down',
  'drop db': 'drop c#',
  'db standard': 'c# standard',
  'drop bb': 'drop a#',
  'whole step down': 'd standard',
  'full step down': 'd standard'
}

/** Strings closest to standard for a list of names like "D A D G B E". */
function pitchesFromNames(names: string[]): number[] | null {
  const reference = TUNINGS.find(
    (t) => t.pitches.length === names.length && /Standard|Bass/.test(t.name)
  )
  if (!reference) return null
  const pitches = names.map((raw, i) => {
    const upper = raw.toUpperCase()
    const note = NOTE_NAMES.indexOf((FLATS[upper] ?? upper) as (typeof NOTE_NAMES)[number])
    if (note < 0) return NaN
    const up = mod12(note - reference.pitches[i])
    // Players tune down rather than up when both are possible
    return reference.pitches[i] + (up > 4 ? up - 12 : up)
  })
  return pitches.some(Number.isNaN) ? null : pitches
}

/** Understands "Drop D", "Standard (E A D G B E)" and plain note lists. Null when unclear. */
export function parseTuning(text: string | undefined): number[] | null {
  const clean = (text ?? '').trim()
  if (!clean) return null
  const inner = clean.match(/\(([^)]+)\)/)?.[1] ?? clean
  // "FADGBE" is a tuning too. Names like "DADGAD" come out the same either way
  const notes = /^([A-G][#b]?){4,8}$/.test(inner)
    ? (inner.match(/[A-G][#b]?/g) ?? [])
    : inner.split(/[\s,-]+/).filter(Boolean)
  if (notes.length >= 4 && notes.every((n) => /^[A-G][#b]?\d?$/i.test(n))) {
    const pitches = pitchesFromNames(notes.map((n) => n.replace(/\d/, '')))
    if (pitches) return pitches
  }
  const name = clean
    .replace(/\(.*\)/, '')
    .trim()
    .toLowerCase()
  const wanted = ALIASES[name] ?? name
  return TUNINGS.find((t) => t.name.toLowerCase() === wanted)?.pitches ?? null
}

/** Semitones of turning it takes to get from one tuning to another, over all strings. */
export function tuningDistance(from: number[], to: number[]): number {
  if (from.length !== to.length) return 100
  return from.reduce((sum, pitch, i) => sum + Math.abs(pitch - to[i]), 0)
}

// --- Chords -------------------------------------------------------------------------------------

export interface ChordType {
  id: string
  /** Added to the root: "C" + "m7". */
  suffix: string
  label: string
  intervals: number[]
  /** May be left out on a guitar without changing what the chord is. */
  optional?: number[]
}

export const CHORD_TYPES: ChordType[] = [
  { id: 'maj', suffix: '', label: 'Major', intervals: [0, 4, 7] },
  { id: 'min', suffix: 'm', label: 'Minor', intervals: [0, 3, 7] },
  { id: '5', suffix: '5', label: 'Power chord', intervals: [0, 7] },
  { id: '7', suffix: '7', label: 'Dominant 7', intervals: [0, 4, 7, 10], optional: [7] },
  { id: 'maj7', suffix: 'maj7', label: 'Major 7', intervals: [0, 4, 7, 11], optional: [7] },
  { id: 'm7', suffix: 'm7', label: 'Minor 7', intervals: [0, 3, 7, 10], optional: [7] },
  { id: 'sus2', suffix: 'sus2', label: 'Sus 2', intervals: [0, 2, 7] },
  { id: 'sus4', suffix: 'sus4', label: 'Sus 4', intervals: [0, 5, 7] },
  { id: '7sus4', suffix: '7sus4', label: '7 sus 4', intervals: [0, 5, 7, 10], optional: [7] },
  { id: '6', suffix: '6', label: 'Major 6', intervals: [0, 4, 7, 9], optional: [7] },
  { id: 'm6', suffix: 'm6', label: 'Minor 6', intervals: [0, 3, 7, 9], optional: [7] },
  { id: 'add9', suffix: 'add9', label: 'Add 9', intervals: [0, 2, 4, 7] },
  { id: 'madd9', suffix: 'm(add9)', label: 'Minor add 9', intervals: [0, 2, 3, 7] },
  { id: '9', suffix: '9', label: 'Dominant 9', intervals: [0, 2, 4, 7, 10], optional: [7] },
  { id: 'maj9', suffix: 'maj9', label: 'Major 9', intervals: [0, 2, 4, 7, 11], optional: [7] },
  { id: 'm9', suffix: 'm9', label: 'Minor 9', intervals: [0, 2, 3, 7, 10], optional: [7] },
  { id: '7#9', suffix: '7#9', label: '7 sharp 9', intervals: [0, 3, 4, 7, 10], optional: [7] },
  { id: 'dim', suffix: 'dim', label: 'Diminished', intervals: [0, 3, 6] },
  { id: 'dim7', suffix: 'dim7', label: 'Diminished 7', intervals: [0, 3, 6, 9] },
  { id: 'm7b5', suffix: 'm7b5', label: 'Half-diminished', intervals: [0, 3, 6, 10] },
  { id: 'aug', suffix: 'aug', label: 'Augmented', intervals: [0, 4, 8] }
]

/** Fret per string, low to high. Null is a muted string. */
export type ChordShape = (number | null)[]

const fretted = (shape: ChordShape): number[] => shape.filter((f): f is number => !!f)

/** How many fingers a shape takes. One finger may hold down several strings at its lowest fret. */
export function fingersNeeded(shape: ChordShape): number {
  const frets = fretted(shape)
  if (frets.length === 0) return 0
  const lowest = Math.min(...frets)
  const first = shape.indexOf(lowest)
  const last = shape.lastIndexOf(lowest)
  // The bar lies across everything between, so an open or muted string there rules it out
  const canBar = shape.slice(first, last + 1).every((f) => f !== null && f >= lowest)
  return canBar ? 1 + frets.filter((f) => f > lowest).length : frets.length
}

/** Playable shapes, the most comfortable ones first. */
export function findChordShapes(
  root: number,
  type: ChordType,
  tuning: number[],
  limit = 12
): ChordShape[] {
  const wanted = type.intervals.map((i) => mod12(root + i))
  const needed = type.intervals
    .filter((i) => !type.optional?.includes(i))
    .map((i) => mod12(root + i))
  const found = new Map<string, { shape: ChordShape; score: number }>()
  const minStrings = Math.min(tuning.length, type.intervals.length === 2 ? 2 : 3)

  for (let position = 1; position <= 12; position++) {
    const options = tuning.map((open) => {
      const frets: (number | null)[] = [null]
      if (wanted.includes(mod12(open))) frets.push(0)
      for (let fret = position; fret < position + 4; fret++) {
        if (wanted.includes(mod12(open + fret))) frets.push(fret)
      }
      return frets
    })

    const walk = (shape: ChordShape): void => {
      if (shape.length < tuning.length) {
        for (const fret of options[shape.length]) {
          const next = [...shape, fret]
          // Muted strings only at the edges: gaps in the middle are hard to strum
          const firstPlayed = next.findIndex((f) => f !== null)
          const gap = next.findIndex((f, i) => i > firstPlayed && f === null)
          if (firstPlayed >= 0 && gap > 0 && next.slice(gap).some((f) => f !== null)) continue
          if (fingersNeeded(next) > 4) continue
          walk(next)
        }
        return
      }
      const played = shape
        .map((fret, string) => (fret === null ? null : tuning[string] + fret))
        .filter((p): p is number => p !== null)
      if (played.length < minStrings) return
      if (mod12(Math.min(...played)) !== mod12(root)) return
      if (!needed.every((n) => played.some((p) => mod12(p) === n))) return

      const key = shape.join()
      if (found.has(key)) return
      const frets = fretted(shape)
      const span = frets.length ? Math.max(...frets) - Math.min(...frets) : 0
      const highest = frets.length ? Math.max(...frets) : 0
      const missing = wanted.filter((n) => !played.some((p) => mod12(p) === n)).length
      const score =
        (frets.length ? Math.min(...frets) : 0) * 1.2 +
        highest * 0.4 +
        span * 1.5 +
        fingersNeeded(shape) +
        (tuning.length - played.length) * 1.6 +
        missing * 3 -
        shape.filter((f) => f === 0).length * 0.6 +
        // Open strings next to a shape high up the neck are rarely what someone looks for
        (highest > 5 && shape.includes(0) ? 8 : 0)
      found.set(key, { shape, score })
    }
    walk([])
  }

  const ranked = [...found.values()].sort((a, b) => a.score - b.score)
  const result: ChordShape[] = []
  for (const { shape } of ranked) {
    // Leave out shapes that are another one with a string muted
    const partOfOther = result.some((other) =>
      shape.every((fret, i) => fret === null || fret === other[i])
    )
    if (!partOfOther) result.push(shape)
    if (result.length >= limit) break
  }
  return result
}

/** The pitches of a chord name like "F#m", as a guitar would play them. */
export function chordPitches(name: string): number[] {
  const [, root, suffix] = name.match(/^([A-G]#?)(.*)$/) ?? ['', 'C', '']
  const type = CHORD_TYPES.find((t) => t.suffix === suffix) ?? CHORD_TYPES[0]
  const index = NOTE_NAMES.indexOf(root as (typeof NOTE_NAMES)[number])
  const shape = findChordShapes(index, type, STANDARD_TUNING, 1)[0] ?? []
  return shape.flatMap((fret, string) => (fret === null ? [] : [STANDARD_TUNING[string] + fret]))
}

/** Names for a set of pitches, the likeliest first. */
export function nameChord(pitches: number[]): string[] {
  const classes = [...new Set(pitches.map(mod12))]
  if (classes.length < 2) return []
  const bass = mod12(Math.min(...pitches))
  const names: { name: string; score: number }[] = []
  for (const root of classes) {
    const intervals = classes.map((c) => mod12(c - root))
    for (const type of CHORD_TYPES) {
      if (!intervals.every((i) => type.intervals.includes(i))) continue
      const missing = type.intervals.filter((i) => !intervals.includes(i))
      if (missing.some((i) => !type.optional?.includes(i))) continue
      const slash = bass === root ? '' : `/${noteName(bass)}`
      names.push({
        name: `${noteName(root)}${type.suffix}${slash}`,
        score: missing.length + (slash ? 2 : 0) + type.intervals.length * 0.1
      })
    }
  }
  return names.sort((a, b) => a.score - b.score).map((n) => n.name)
}

// --- Scales -------------------------------------------------------------------------------------

export const SCALES: { name: string; intervals: number[] }[] = [
  { name: 'Minor pentatonic', intervals: [0, 3, 5, 7, 10] },
  { name: 'Major pentatonic', intervals: [0, 2, 4, 7, 9] },
  { name: 'Blues', intervals: [0, 3, 5, 6, 7, 10] },
  { name: 'Major (Ionian)', intervals: [0, 2, 4, 5, 7, 9, 11] },
  { name: 'Minor (Aeolian)', intervals: [0, 2, 3, 5, 7, 8, 10] },
  { name: 'Dorian', intervals: [0, 2, 3, 5, 7, 9, 10] },
  { name: 'Phrygian', intervals: [0, 1, 3, 5, 7, 8, 10] },
  { name: 'Lydian', intervals: [0, 2, 4, 6, 7, 9, 11] },
  { name: 'Mixolydian', intervals: [0, 2, 4, 5, 7, 9, 10] },
  { name: 'Locrian', intervals: [0, 1, 3, 5, 6, 8, 10] },
  { name: 'Harmonic minor', intervals: [0, 2, 3, 5, 7, 8, 11] },
  { name: 'Melodic minor', intervals: [0, 2, 3, 5, 7, 9, 11] },
  { name: 'Phrygian dominant', intervals: [0, 1, 4, 5, 7, 8, 10] },
  { name: 'Whole tone', intervals: [0, 2, 4, 6, 8, 10] }
]

export const INTERVAL_NAMES = [
  'Unison',
  'Minor 2nd',
  'Major 2nd',
  'Minor 3rd',
  'Major 3rd',
  'Perfect 4th',
  'Tritone',
  'Perfect 5th',
  'Minor 6th',
  'Major 6th',
  'Minor 7th',
  'Major 7th',
  'Octave'
]
export const DEGREE_NAMES = ['R', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7']

// --- Capo ---------------------------------------------------------------------------------------

/** Keys whose chords are mostly open shapes. */
export const EASY_KEYS = { major: ['C', 'G', 'D', 'A', 'E'], minor: ['A', 'E', 'D', 'B'] } as const

export interface CapoOption {
  capo: number
  /** The key to think in while the capo is on. */
  shapes: string
}

/** Where to put a capo so that easy shapes sound in the wanted key. */
export const capoOptions = (key: string, minor: boolean): CapoOption[] =>
  EASY_KEYS[minor ? 'minor' : 'major']
    .map((shapes) => ({
      capo: mod12(NOTE_NAMES.indexOf(key as 'C') - NOTE_NAMES.indexOf(shapes as 'C')),
      shapes
    }))
    .filter((o) => o.capo <= 9)
    .sort((a, b) => a.capo - b.capo)

/** The chords that belong to a key. */
export function keyChords(key: string, minor: boolean): string[] {
  const root = NOTE_NAMES.indexOf(key as 'C')
  const steps = minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]
  const kinds = minor ? ['m', 'dim', '', 'm', 'm', '', ''] : ['', 'm', 'm', '', '', 'm', 'dim']
  return steps.map((step, i) => noteName(root + step) + kinds[i])
}
