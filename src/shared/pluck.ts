import { pitchToHz } from './music'

export const PLUCK_SECONDS = 3.2

/** Above this the overtones sound like wire, not like a guitar. */
const BRIGHTEST_HZ = 7000
/** Where the string is plucked, as a part of its length. Nearer to the bridge is sharper. */
const PLUCK_AT = 0.17
const ATTACK_SECONDS = 0.0015

const bump = (hz: number, center: number, width: number): number =>
  Math.exp(-(((hz - center) / width) ** 2))

/** The wooden body holds back the lowest lows, which only boom, and softens the highs. */
const body = (hz: number): number =>
  ((1 + 0.4 * bump(hz, 215, 70)) * (hz / Math.hypot(hz, 150))) / (1 + (hz / 5000) ** 2)

/**
 * One plucked note. It is added up from its overtones, so each of them can fade at its own
 * pace: the high ones give the pick its edge and are gone soon, or it would sound like metal.
 */
export function pluckSamples(pitch: number, rate: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.floor(rate * PLUCK_SECONDS))
  const base = pitchToHz(pitch)
  // High strings ring shorter
  const baseFade = 0.9 + base / 400

  for (let n = 1; n * base < Math.min(BRIGHTEST_HZ, rate / 2); n++) {
    const hz = n * base
    const level = (Math.abs(Math.sin(n * Math.PI * PLUCK_AT)) / n ** 0.75) * body(hz)
    const fade = baseFade + 0.2 * (n - 1) + (hz / 2000) ** 2
    // Each sample of a fading sine follows from the two before it
    const shrink = Math.exp(-fade / rate)
    const step = (2 * Math.PI * hz) / rate
    const turn = 2 * shrink * Math.cos(step)
    const keep = shrink * shrink
    let before = 0
    let now = level * shrink * Math.sin(step)
    // Inaudible after this
    const length = Math.min(out.length, Math.ceil((Math.log(level / 1e-5) / fade) * rate))
    for (let i = 1; i < length; i++) {
      out[i] += now
      const next = turn * now - keep * before
      before = now
      now = next
    }
  }

  const attack = Math.ceil(rate * ATTACK_SECONDS)
  for (let i = 0; i < attack; i++) out[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / attack)
  const end = Math.floor(rate * 0.3)
  for (let i = 0; i < end; i++) out[out.length - 1 - i] *= i / end

  let peak = 0
  for (const sample of out) peak = Math.max(peak, Math.abs(sample))
  for (let i = 0; i < out.length; i++) out[i] *= 0.6 / peak
  return out
}
