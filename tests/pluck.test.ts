import { describe, expect, it } from 'vitest'
import { PLUCK_SECONDS, pluckSamples } from '../src/shared/pluck'

const RATE = 22050

/** Share of the sound that changes quickly from sample to sample, which is its brightness. */
const brightness = (samples: Float32Array, from: number): number => {
  let change = 0
  let all = 0
  for (let i = Math.floor(from * RATE) + 1; i < (from + 0.2) * RATE; i++) {
    change += (samples[i] - samples[i - 1]) ** 2
    all += samples[i] ** 2
  }
  return change / all
}

describe('pluckSamples', () => {
  it('starts and ends in silence and never gets too loud', () => {
    for (const pitch of [28, 40, 64, 88]) {
      const samples = pluckSamples(pitch, RATE)
      expect(samples.length).toBe(Math.floor(RATE * PLUCK_SECONDS))
      expect(samples[0]).toBeCloseTo(0)
      expect(samples[samples.length - 1]).toBeCloseTo(0)
      expect(Math.max(...samples.map(Math.abs))).toBeCloseTo(0.42)
    }
  })

  it('gets softer in tone while it rings', () => {
    const samples = pluckSamples(40, RATE)
    expect(brightness(samples, 1)).toBeLessThan(brightness(samples, 0.01) / 2)
  })

  it('plays the right note', () => {
    // A of 110 Hz goes up through zero 110 times a second once the overtones are gone
    const samples = pluckSamples(45, RATE).subarray(RATE * 1.5, RATE * 2.5)
    let ups = 0
    for (let i = 1; i < samples.length; i++) if (samples[i - 1] < 0 && samples[i] >= 0) ups++
    expect(Math.abs(ups - 110)).toBeLessThanOrEqual(1)
  })
})
