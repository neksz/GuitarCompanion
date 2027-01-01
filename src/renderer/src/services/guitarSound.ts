import { pluckSamples } from '../../../shared/pluck'

let ctx: AudioContext | null = null
let limiter: DynamicsCompressorNode | null = null
const plucks = new Map<number, AudioBuffer>()

export function audioContext(): AudioContext {
  if (!ctx || ctx.state === 'closed') ctx = new AudioContext()
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}

/** Chords add up. This holds back what would be too loud and crackle. */
function output(context: AudioContext): AudioNode {
  if (limiter?.context === context) return limiter
  limiter = new DynamicsCompressorNode(context, {
    threshold: -8,
    knee: 8,
    ratio: 8,
    attack: 0.003,
    release: 0.2
  })
  limiter.connect(context.destination)
  return limiter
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

/** Plays a note. `at` is a time of the audio clock. Returns a way to cut it off. */
export function playPitch(pitch: number, at = 0, volume = 0.5): () => void {
  const context = audioContext()
  const source = context.createBufferSource()
  const gain = context.createGain()
  source.buffer = pluck(pitch)
  gain.gain.value = volume
  source.connect(gain).connect(output(context))
  source.start(Math.max(at, context.currentTime))
  return () => {
    gain.gain.setTargetAtTime(0, context.currentTime, 0.03)
    source.stop(context.currentTime + 0.2)
  }
}

/** Notes together, or spread out when `gap` seconds lie between them. */
export function playPitches(pitches: number[], gap = 0.03): () => void {
  // New notes take a moment to make, and the clock goes on meanwhile
  pitches.forEach(pluck)
  const start = audioContext().currentTime + 0.05
  const volume = gap < 0.1 ? 0.9 / Math.sqrt(pitches.length + 1) : 0.6
  const stops = pitches.map((pitch, i) => playPitch(pitch, start + i * gap, volume))
  return () => stops.forEach((stop) => stop())
}
