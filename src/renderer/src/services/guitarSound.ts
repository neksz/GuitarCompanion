import type { SoundStep } from '../../../shared/ear'
import { pitchToHz } from '../../../shared/music'

interface Sample {
  pitch: number
  buffer: AudioBuffer
}

/** Cuts a note off, now or at a time of the audio clock. */
export type Stop = (at?: number) => void

let ctx: AudioContext | null = null
let samples: Sample[] = []
let loading: Promise<void> | null = null

export function audioContext(): AudioContext {
  if (!ctx || ctx.state === 'closed') ctx = new AudioContext()
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}

/** Fetches the recorded notes once. Until then nothing can be played. */
export function loadGuitar(): Promise<void> {
  loading ??= (async () => {
    const { SAMPLES } = await import('./guitarSamples')
    // Needs no tap of the user first, unlike one that plays
    const decoder = new OfflineAudioContext(1, 1, 44100)
    samples = await Promise.all(
      SAMPLES.map(async ({ pitch, url }) => ({
        pitch,
        buffer: await decoder.decodeAudioData(await (await fetch(url)).arrayBuffer())
      }))
    )
  })().catch((err) => {
    console.error('[guitarSound] The guitar could not be loaded', err)
    loading = null
  })
  return loading
}

export type Voice = 'clean' | 'overdrive' | 'keys'

/** Bends loud parts softly, like an amplifier that is turned up. */
const DRIVE_CURVE = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 3))

/** A plain keyboard tone. Made of sines, so it differs clearly from a string. */
function playKeys(context: AudioContext, pitch: number, at: number, out: GainNode): Stop {
  const start = Math.max(at, context.currentTime)
  const tone = context.createOscillator()
  const overtones = new Float32Array([0, 1, 0.45, 0.2, 0.12, 0.05, 0.03])
  tone.setPeriodicWave(context.createPeriodicWave(new Float32Array(7), overtones))
  tone.frequency.value = pitchToHz(pitch)
  const fade = context.createGain()
  fade.gain.setValueAtTime(0, start)
  fade.gain.linearRampToValueAtTime(0.6, start + 0.008)
  fade.gain.setTargetAtTime(0, start + 0.008, 0.9)
  tone.connect(fade).connect(out)
  tone.start(start)
  tone.stop(start + 5)
  return (end) => tone.stop(end)
}

/** Plays a note, when the guitar is loaded. `at` is a time of the audio clock. */
export function playPitch(pitch: number, at = 0, volume = 0.5, voice: Voice = 'clean'): Stop {
  if (samples.length === 0) return () => {}
  const context = audioContext()
  const gain = context.createGain()
  gain.gain.value = volume
  gain.connect(context.destination)
  let stopSource: Stop
  if (voice === 'keys') {
    stopSource = playKeys(context, pitch, at, gain)
  } else {
    // The closest recording, a little faster or slower
    const sample = samples.reduce((best, s) =>
      Math.abs(s.pitch - pitch) < Math.abs(best.pitch - pitch) ? s : best
    )
    const source = context.createBufferSource()
    source.buffer = sample.buffer
    source.playbackRate.value = 2 ** ((pitch - sample.pitch) / 12)
    if (voice === 'overdrive') {
      // Each note on its own. Bent together, the notes of a chord would growl
      const push = context.createGain()
      const drive = context.createWaveShaper()
      const speaker = context.createBiquadFilter()
      push.gain.value = 5
      drive.curve = DRIVE_CURVE
      drive.oversample = '4x'
      speaker.type = 'lowpass'
      speaker.frequency.value = 3200
      const level = context.createGain()
      level.gain.value = 0.4
      source.connect(push).connect(drive).connect(speaker).connect(level).connect(gain)
    } else {
      source.connect(gain)
    }
    source.start(Math.max(at, context.currentTime))
    stopSource = (end) => source.stop(end)
  }
  return (end = 0) => {
    const from = Math.max(end, context.currentTime)
    gain.gain.setTargetAtTime(0, from, 0.03)
    stopSource(from + 0.25)
  }
}

/** Root and fifth, held until stopped. */
export function startDrone(root: number): () => void {
  const ctx = audioContext()
  const out = ctx.createGain()
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 700
  out.gain.setValueAtTime(0, ctx.currentTime)
  out.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 1.2)
  filter.connect(out).connect(ctx.destination)
  const oscillators = [0, 7, 12].flatMap((interval) =>
    // Two slightly apart sound like a held string instead of a test tone
    [-3, 3].map((detune) => {
      const osc = ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.value = pitchToHz(36 + root + interval)
      osc.detune.value = detune
      osc.connect(filter)
      osc.start()
      return osc
    })
  )
  return () => {
    out.gain.cancelScheduledValues(ctx.currentTime)
    out.gain.setTargetAtTime(0, ctx.currentTime, 0.15)
    oscillators.forEach((osc) => osc.stop(ctx.currentTime + 1))
  }
}

let stopLast = (): void => {}

/** Between the strings of a strum, in seconds. */
const STRUM = 0.03

/**
 * Notes and chords at their times. Like on a real guitar, what still rings from before is damped.
 * It would also add up until the sound breaks. `onEnd` is called after `length` seconds, unless
 * something else is played before.
 */
export function playSteps(
  steps: SoundStep[],
  {
    voice,
    length = 0,
    onEnd,
    onStep
  }: {
    voice?: Voice
    length?: number
    onEnd?: () => void
    /** Called as each step sounds, and with null when it is over or cut short. */
    onStep?: (index: number | null) => void
  } = {}
): () => void {
  stopLast()
  // Here and not after loading: phones only allow sound that starts with a tap
  const context = audioContext()
  let stops: Stop[] = []
  let cancelled = false
  const timers: ReturnType<typeof setTimeout>[] = []
  const later = (run: () => void, seconds: number): void => {
    timers.push(setTimeout(run, (seconds + 0.05) * 1000))
  }
  const play = (): void => {
    if (cancelled) return
    const start = context.currentTime + 0.05
    stops = steps.flatMap(({ pitches, at, until }) =>
      pitches.map((pitch, i) => {
        const volume = pitches.length > 1 ? 1 / Math.sqrt(pitches.length + 1) : 0.7
        const stop = playPitch(pitch, start + at + i * STRUM, volume, voice)
        if (until !== undefined) stop(start + until)
        return stop
      })
    )
    if (onStep) steps.forEach((step, i) => later(() => onStep(i), step.at))
    later(() => {
      onStep?.(null)
      onEnd?.()
    }, length)
  }
  if (samples.length > 0) play()
  else void loadGuitar().then(play)
  stopLast = () => {
    cancelled = true
    timers.forEach(clearTimeout)
    onStep?.(null)
    stops.forEach((stop) => stop())
  }
  return stopLast
}

/** Notes together, or spread out when `gap` seconds lie between them. */
export const playPitches = (
  pitches: number[],
  gap = 0,
  onStep?: (index: number | null) => void
): (() => void) =>
  playSteps(
    gap < 0.1 ? [{ pitches, at: 0 }] : pitches.map((p, i) => ({ pitches: [p], at: i * gap })),
    { onStep, length: gap * pitches.length + 0.3 }
  )
