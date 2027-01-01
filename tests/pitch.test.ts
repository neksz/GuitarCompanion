import { describe, expect, it } from 'vitest'
import { pitchToHz } from '../src/shared/music'
import { createNoteSettler, detectPitch, distanceInOctave, pitchWindow } from '../src/shared/pitch'

const tone = (pitch: number, rate: number, overtones = [1], loudness = 0.2): Float32Array =>
  Float32Array.from({ length: pitchWindow(rate) }, (_, i) =>
    overtones.reduce(
      (sum, level, k) =>
        sum +
        loudness * level * Math.sin((2 * Math.PI * pitchToHz(pitch) * (k + 1) * i) / rate + k),
      0
    )
  )

describe('pitch detection', () => {
  it('hears every note of a guitar and a voice within 5 cents', () => {
    for (const rate of [44100, 48000]) {
      // Like low strings, whose overtones are louder than the note itself
      for (const overtones of [[1], [0.4, 1, 0.7, 0.4, 0.2], [1, 0.5, 0.33, 0.25]]) {
        for (let pitch = 28; pitch <= 84; pitch++) {
          const heard = detectPitch(tone(pitch, rate, overtones), rate)
          expect(heard, `${pitch} at ${rate}`).not.toBeNull()
          expect(Math.abs(heard! - pitch), `${pitch} at ${rate}`).toBeLessThan(0.05)
        }
      }
    }
  })

  it('hears how far off a note is', () => {
    expect(detectPitch(tone(60.3, 48000), 48000)).toBeCloseTo(60.3, 1)
  })

  it('hears nothing in silence and noise', () => {
    expect(detectPitch(new Float32Array(3000), 48000)).toBeNull()
    expect(detectPitch(tone(60, 48000, [1], 0.001), 48000)).toBeNull()
    let seed = 1
    const noise = Float32Array.from({ length: 3000 }, () => {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647 - 0.5
    })
    expect(detectPitch(noise, 48000)).toBeNull()
  })

  it('compares notes of different octaves', () => {
    expect(distanceInOctave(48, 60)).toBe(0)
    expect(distanceInOctave(59.5, 48)).toBe(-0.5)
    expect(distanceInOctave(61, 72)).toBe(1)
  })
})

describe('held notes', () => {
  /** What is reported for pitches that come every 40 ms. */
  const listen = (pitches: (number | null)[], hold = 300): number[] => {
    const settle = createNoteSettler(hold)
    return pitches.flatMap((p, i) => settle(p, i * 40) ?? [])
  }
  const held = <T>(pitch: T, times = 12): T[] => Array<T>(times).fill(pitch)

  it('reports a held note once', () => {
    expect(listen(held(60, 50))).toEqual([60])
  })

  it('does not report what is only passed on the way', () => {
    expect(listen([...held(57, 3), 58, 59, ...held(60)])).toEqual([60])
  })

  it('bridges dropouts, and reports a note again after a pause', () => {
    expect(listen([...held(60, 5), null, ...held(60, 5)])).toEqual([60])
    expect(listen([...held(60), ...held(null, 8), ...held(60)])).toEqual([60, 60])
  })

  it('does not take the octave of a ringing string for a new note', () => {
    expect(listen([...held(45), ...held(57), ...held(50)])).toEqual([45, 50])
  })
})
