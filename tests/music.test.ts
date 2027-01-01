import { describe, expect, it } from 'vitest'
import {
  CHORD_TYPES,
  STANDARD_TUNING,
  TUNINGS,
  capoOptions,
  fingersNeeded,
  findChordShapes,
  keyChords,
  nameChord,
  parseTuning,
  pitchName,
  tuningDistance
} from '../src/shared/music'

const type = (id: string): (typeof CHORD_TYPES)[number] => CHORD_TYPES.find((t) => t.id === id)!
const shapes = (root: number, id: string): string[] =>
  findChordShapes(root, type(id), STANDARD_TUNING).map((s) => s.map((f) => f ?? 'x').join(''))
const play = (shape: string): number[] =>
  [...shape].flatMap((f, i) => (f === 'x' ? [] : [STANDARD_TUNING[i] + Number(f)]))

describe('chords', () => {
  it.each([
    ['C', 0, 'maj', 'x32010'],
    ['G', 7, 'maj', '320003'],
    ['D', 2, 'maj', 'xx0232'],
    ['Am', 9, 'min', 'x02210'],
    ['Em', 4, 'min', '022000'],
    ['E7', 4, '7', '020100']
  ])('finds the usual %s first', (_name, root, id, expected) => {
    expect(shapes(root, id).slice(0, 2)).toContain(expected)
  })

  it('finds barre chords', () => {
    expect(shapes(5, 'maj')).toContain('133211')
    expect(fingersNeeded([1, 3, 3, 2, 1, 1])).toBe(4)
    expect(fingersNeeded([null, 0, 2, 2, 1, 0])).toBe(3)
  })

  it('has shapes for every chord in the most used tunings', () => {
    for (const t of CHORD_TYPES) {
      for (const tuning of TUNINGS.filter((x) => ['Standard', 'Drop D'].includes(x.name))) {
        for (const root of [0, 5, 10]) {
          expect(
            findChordShapes(root, t, tuning.pitches).length,
            `${t.id} ${tuning.name}`
          ).not.toBe(0)
        }
      }
    }
  })

  it.each([
    ['x32010', 'C'],
    ['x02210', 'Am'],
    ['xx0232', 'D'],
    ['x02010', 'Am7'],
    ['032010', 'C/E'],
    ['022xxx', 'E5']
  ])('names %s as %s', (shape, name) => {
    expect(nameChord(play(shape))[0]).toBe(name)
  })
})

describe('tunings', () => {
  it('understands names and note lists', () => {
    expect(parseTuning('Drop D')).toEqual([38, 45, 50, 55, 59, 64])
    expect(parseTuning('Half-Step Down (Eb Ab Db Gb Bb Eb)')).toEqual([39, 44, 49, 54, 58, 63])
    expect(parseTuning('d a d g a d')).toEqual(parseTuning('DADGAD'))
    expect(parseTuning('B E A D G B E')).toHaveLength(7)
    expect(parseTuning('')).toBeNull()
    expect(parseTuning('Mystery')).toBeNull()
  })

  it('reads every built-in six-string tuning back from its notes', () => {
    for (const t of TUNINGS.filter((x) => x.pitches.length === 6)) {
      const notes = t.pitches.map((p) => pitchName(p)).join(' ')
      expect(parseTuning(notes), t.name).toEqual(t.pitches)
    }
  })

  it('measures how far apart they are', () => {
    expect(tuningDistance(STANDARD_TUNING, parseTuning('Drop D')!)).toBe(2)
    expect(tuningDistance(STANDARD_TUNING, parseTuning('Half-Step Down')!)).toBe(6)
  })
})

describe('keys', () => {
  it('suggests capo positions', () => {
    expect(capoOptions('A#', false)).toContainEqual({ capo: 3, shapes: 'G' })
    expect(capoOptions('G', false)[0]).toEqual({ capo: 0, shapes: 'G' })
  })
  it('lists the chords of a key', () => {
    expect(keyChords('G', false)).toEqual(['G', 'Am', 'Bm', 'C', 'D', 'Em', 'F#dim'])
    expect(keyChords('A', true)).toEqual(['Am', 'Bdim', 'C', 'Dm', 'Em', 'F', 'G'])
  })
})
