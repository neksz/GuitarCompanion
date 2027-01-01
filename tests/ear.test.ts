import { describe, expect, it } from 'vitest'
import {
  addResult,
  answerForPitch,
  answerNote,
  cadence,
  currentLevel,
  EXERCISES,
  INTERVAL_SONGS,
  itemWeight,
  joinSounds,
  levelDone,
  levelOf,
  mixUps,
  newQuestion,
  questionSound,
  type EarExercise,
  type EarResult
} from '../src/shared/ear'
import { chordPitches, INTERVAL_NAMES } from '../src/shared/music'
import type { IEarRecord } from '../src/shared/practice'

const DAY = '2026-03-10'
const YESTERDAY = '2026-03-09'
type Progress = Pick<IEarRecord, 'items' | 'days'>

const result = (played: string, answered: string, extra: Partial<EarResult> = {}): EarResult => ({
  level: 0,
  day: DAY,
  answers: [{ played, answered }],
  right: played === answered,
  hearings: 1,
  ...extra
})
const many = (times: number, each: EarResult, from?: Progress): Progress => {
  let record = from
  for (let i = 0; i < times; i++) record = addResult(record, each)
  return record!
}
/** Repeatable, so a failure can be looked at. */
const dice =
  (seed = 1) =>
  (): number => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }

describe('ear training questions', () => {
  const random = dice()
  for (const exercise of Object.keys(EXERCISES) as EarExercise[]) {
    it(`asks playable and answerable questions: ${exercise}`, () => {
      EXERCISES[exercise].levels.forEach((level, index) => {
        for (let i = 0; i < 150; i++) {
          const q = newQuestion(exercise, index, { day: DAY, random })
          expect(q.answer).toHaveLength(level.length ?? 1)
          q.answer.forEach((id, k) => {
            expect(level.items.map((item) => item.id)).toContain(id)
            // The same one twice in a row could not be told apart by the microphone
            if (k > 0) expect(id).not.toBe(q.answer[k - 1])
          })
          const sound = questionSound(q)
          expect(sound.steps.length).toBeGreaterThan(0)
          for (const pitch of sound.steps.flatMap((s) => s.pitches)) {
            expect(pitch).toBeGreaterThanOrEqual(38)
            expect(pitch).toBeLessThanOrEqual(80)
          }
          // Notes of a key can be answered on the neck, in any octave
          if (EXERCISES[exercise].inKey) {
            expect(q.pitches.map((p) => answerForPitch(q, p))).toEqual(q.answer)
            expect(q.pitches.map((p) => answerForPitch(q, p + 12))).toEqual(q.answer)
            expect(q.pitches.map((p) => p % 12)).toEqual(q.answer.map((a) => answerNote(q, a)))
          }
        }
      })
    })
  }

  it('does not ask the same thing twice in a row', () => {
    let last = newQuestion('degrees', 0, { day: DAY, random })
    for (let i = 0; i < 50; i++) {
      const next = newQuestion('degrees', 0, { day: DAY, random, last })
      expect(next.answer).not.toEqual(last.answer)
      last = next
    }
  })

  it('starts with what was missed yesterday, until it was asked', () => {
    const missed = addResult(undefined, result('5', '4', { day: YESTERDAY }))
    for (let i = 0; i < 20; i++) {
      expect(newQuestion('degrees', 1, { day: DAY, random, record: missed }).answer).toEqual(['5'])
    }
    expect(addResult(missed, result('5', '5')).items['5'].missedOn).toBeUndefined()
    expect(addResult(missed, result('5', '4')).items['5'].missedOn).toBe(DAY)
  })

  it('stays in the key when told to', () => {
    const first = newQuestion('degrees', 3, { day: DAY, random })
    const next = newQuestion('degrees', 3, { day: DAY, random, last: first, sameKey: true })
    expect([next.root, next.minor]).toEqual([first.root, first.minor])
  })

  it('turns an interval around', () => {
    const q = newQuestion('intervals', 0, { day: DAY, random, direction: 'down' })
    const [[high], [low]] = questionSound(q).steps.map((s) => s.pitches)
    expect(high).toBeGreaterThan(low)
    expect(low).toBe(q.root)
  })

  it('plays what a wrong answer sounds like', () => {
    const q = newQuestion('chords', 0, { day: DAY, random })
    expect(questionSound(q, 'Minor').steps[0].pitches).toEqual([q.root, q.root + 3, q.root + 7])
  })

  it('knows a song for each interval', () => {
    expect(Object.keys(INTERVAL_SONGS)).toEqual(INTERVAL_NAMES.slice(1))
  })
})

describe('the key', () => {
  it('is set by 1 4 5 1, with a major 5 in minor too', () => {
    const roots = cadence(57, true).steps.map((s) => Math.min(...s.pitches) % 12)
    expect(roots).toEqual([9, 2, 4, 9])
    expect(cadence(57, true).steps[2].pitches.map((p) => p % 12)).toContain(8)
  })

  it('is heard before the question', () => {
    const key = cadence(48, false)
    const q = newQuestion('melody', 1, { day: DAY, random: dice(3) })
    const joined = joinSounds(key, questionSound(q))
    expect(joined.steps).toHaveLength(4 + 3)
    expect(joined.steps[4].at).toBe(key.length)
    expect(joined.length).toBeCloseTo(key.length + 1.5)
  })

  it('reads chord names', () => {
    expect(chordPitches('Em')).toEqual([40, 47, 52, 55, 59, 64])
  })

  it('tells major from minor chords in a progression', () => {
    const q = { ...newQuestion('progressions', 2, { day: DAY }), root: 48, answer: ['I', 'vi'] }
    const classes = questionSound(q).steps.map((s) => new Set(s.pitches.map((p) => p % 12)))
    expect(classes[0]).toEqual(new Set([0, 4, 7]))
    expect(classes[1]).toEqual(new Set([9, 0, 4]))
    expect(levelOf(q).label).toBe('With vi')
  })
})

describe('ear training progress', () => {
  it('asks more often what is missed or slow', () => {
    const good = many(5, result('3', '3', { ms: 1000 })).items['3']
    const slow = many(5, result('3', '3', { ms: 9000 })).items['3']
    const bad = many(5, result('3', '5')).items['3']
    expect(itemWeight(slow, DAY)).toBeGreaterThan(itemWeight(good, DAY))
    expect(itemWeight(bad, DAY)).toBeGreaterThan(itemWeight(slow, DAY))
    expect(itemWeight(bad, '2026-03-11')).toBeGreaterThan(itemWeight(bad, DAY))
  })

  it('lists what gets mixed up', () => {
    const record = many(2, result('3', '5'), many(3, result('1', '3'), many(4, result('1', '1'))))
    expect(mixUps(record)).toEqual([
      { played: '1', answered: '3', times: 3 },
      { played: '3', answered: '5', times: 2 }
    ])
  })

  it('suggests the next level after two good days', () => {
    const one = many(10, result('1', '1', { day: YESTERDAY }))
    expect(levelDone('degrees', 0, one)).toBe(false)
    // Too few today to say anything
    expect(levelDone('degrees', 0, many(5, result('1', '1'), one))).toBe(false)
    const two = many(10, result('1', '1'), one)
    expect(levelDone('degrees', 0, two)).toBe(true)
    expect(levelDone('degrees', 1, two)).toBe(false)
    expect(levelDone('degrees', 0, many(3, result('1', '3'), two))).toBe(false)
  })

  it('goes on at the level practiced last', () => {
    expect(currentLevel('degrees')).toBe(0)
    const record = addResult(addResult(undefined, result('1', '1')), result('1', '1', { level: 2 }))
    expect(currentLevel('degrees', record)).toBe(2)
    expect(currentLevel('degrees', addResult(record, result('1', '1')))).toBe(0)
  })

  it('counts each note of a melody, but the melody once', () => {
    const record = addResult(undefined, {
      level: 1,
      day: DAY,
      answers: [{ played: '1', answered: '1' }, { played: '3', answered: '4' }, { played: '5' }],
      right: false,
      hearings: 2
    })
    expect(record.days).toEqual([{ day: DAY, level: 1, asked: 1, right: 0, hearings: 2 }])
    expect(record.items['3'].mixed).toEqual({ 4: 1 })
    expect(record.items['5'].mixed).toEqual({})
    expect(record.items['5'].recent).toEqual([0])
  })

  it('does not change the record it was given', () => {
    const before = addResult(undefined, result('1', '3'))
    const copy = structuredClone(before)
    addResult(before, result('1', '1'))
    expect(before).toEqual(copy)
  })
})
