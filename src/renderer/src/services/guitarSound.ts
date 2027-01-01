import { pluckSamples } from '../../../shared/pluck'

let ctx: AudioContext | null = null
const plucks = new Map<number, AudioBuffer>()

export function audioContext(): AudioContext {
  if (!ctx || ctx.state === 'closed') ctx = new AudioContext()
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}

function pluck(pitch: number): AudioBuffer {
  const context = audioContext()
  const known = plucks.get(pitch)
  if (known?.sampleRate === context.sampleRate) return known
  const samples = pluckSamples(pitch, context.sampleRate)
  const buffer = context.createBuffer(1, samples.length, context.sampleRate)
  buffer.copyToChannel(samples, 0)
  plucks.set(pitch, buffer)
  return buffer
}

/** Cuts a note off, now or at a time of the audio clock. */
type Stop = (at?: number) => void

/** Plays a note. `at` is a time of the audio clock. */
export function playPitch(pitch: number, at = 0, volume = 0.5): Stop {
  const context = audioContext()
  const source = context.createBufferSource()
  const gain = context.createGain()
  source.buffer = pluck(pitch)
  gain.gain.value = volume
  source.connect(gain).connect(context.destination)
  source.start(Math.max(at, context.currentTime))
  return (end = 0) => {
    const from = Math.max(end, context.currentTime)
    gain.gain.setTargetAtTime(0, from, 0.03)
    source.stop(from + 0.2)
  }
}

let ringing: Stop[] = []

/**
 * Notes together, or spread out when `gap` seconds lie between them. Like on a real guitar, what
 * still rings from before is damped. It would also add up until the sound breaks.
 */
export function playPitches(pitches: number[], gap = 0.03): () => void {
  // New notes take a moment to make, and the clock goes on meanwhile
  pitches.forEach(pluck)
  const start = audioContext().currentTime + 0.05
  const volume = gap < 0.1 ? 0.9 / Math.sqrt(pitches.length + 1) : 0.6
  ringing.forEach((stop) => stop(start))
  const stops = pitches.map((pitch, i) => playPitch(pitch, start + i * gap, volume))
  ringing = stops
  return () => stops.forEach((stop) => stop())
}
