import { pitchToHz } from '../../../shared/music'

let ctx: AudioContext | null = null
const plucks = new Map<number, AudioBuffer>()
const SECONDS = 2.6

export function audioContext(): AudioContext {
  if (!ctx || ctx.state === 'closed') ctx = new AudioContext()
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}

/** A plucked string: a burst of noise that goes round a delay line and loses its highs. */
function pluck(pitch: number): AudioBuffer {
  const known = plucks.get(pitch)
  if (known) return known
  const context = audioContext()
  const rate = context.sampleRate
  const buffer = context.createBuffer(1, Math.floor(rate * SECONDS), rate)
  const out = buffer.getChannelData(0)
  const period = rate / pitchToHz(pitch)
  const size = Math.ceil(period) + 1
  const line = new Float32Array(size)
  let soft = 0
  for (let i = 0; i < size; i++) {
    soft = 0.5 * soft + 0.5 * (Math.random() * 2 - 1)
    line[i] = soft
  }
  // Half a sample is lost in the averaging below
  const delay = period - 0.5
  const whole = Math.floor(delay)
  const part = delay - whole
  let last = 0
  for (let i = 0; i < out.length; i++) {
    const a = i - whole >= 0 ? out[i - whole] : line[(i + size - whole) % size]
    const b = i - whole - 1 >= 0 ? out[i - whole - 1] : line[(i + size - whole - 1) % size]
    const sample = a * (1 - part) + b * part
    out[i] = (sample + last) * 0.5 * 0.9985
    last = sample
  }
  const fade = Math.floor(rate * 0.2)
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade
  plucks.set(pitch, buffer)
  return buffer
}

/** Plays a note. `at` is a time of the audio clock. Returns a way to cut it off. */
export function playPitch(pitch: number, at = 0, volume = 0.5): () => void {
  const context = audioContext()
  const source = context.createBufferSource()
  const gain = context.createGain()
  source.buffer = pluck(pitch)
  gain.gain.value = volume
  source.connect(gain).connect(context.destination)
  source.start(Math.max(at, context.currentTime))
  return () => {
    gain.gain.setTargetAtTime(0, context.currentTime, 0.03)
    source.stop(context.currentTime + 0.2)
  }
}

/** Notes together, or spread out when `gap` seconds lie between them. */
export function playPitches(pitches: number[], gap = 0.03): () => void {
  const start = audioContext().currentTime + 0.05
  const volume = gap < 0.1 ? 0.9 / Math.sqrt(pitches.length + 1) : 0.6
  const stops = pitches.map((pitch, i) => playPitch(pitch, start + i * gap, volume))
  return () => stops.forEach((stop) => stop())
}
