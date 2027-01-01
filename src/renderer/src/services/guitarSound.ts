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

/** Plays a note, when the guitar is loaded. `at` is a time of the audio clock. */
export function playPitch(pitch: number, at = 0, volume = 0.5): Stop {
  if (samples.length === 0) return () => {}
  const context = audioContext()
  // The closest recording, a little faster or slower
  const sample = samples.reduce((best, s) =>
    Math.abs(s.pitch - pitch) < Math.abs(best.pitch - pitch) ? s : best
  )
  const source = context.createBufferSource()
  const gain = context.createGain()
  source.buffer = sample.buffer
  source.playbackRate.value = 2 ** ((pitch - sample.pitch) / 12)
  gain.gain.value = volume
  source.connect(gain).connect(context.destination)
  source.start(Math.max(at, context.currentTime))
  return (end = 0) => {
    const from = Math.max(end, context.currentTime)
    gain.gain.setTargetAtTime(0, from, 0.03)
    source.stop(from + 0.25)
  }
}

let stopLast = (): void => {}

/**
 * Notes together, or spread out when `gap` seconds lie between them. Like on a real guitar, what
 * still rings from before is damped. It would also add up until the sound breaks.
 */
export function playPitches(pitches: number[], gap = 0.03): () => void {
  stopLast()
  // Here and not after loading: phones only allow sound that starts with a tap
  const context = audioContext()
  let stops: Stop[] = []
  let cancelled = false
  const play = (): void => {
    if (cancelled) return
    const start = context.currentTime + 0.05
    const volume = gap < 0.1 ? 1 / Math.sqrt(pitches.length + 1) : 0.7
    stops = pitches.map((pitch, i) => playPitch(pitch, start + i * gap, volume))
  }
  if (samples.length > 0) play()
  else void loadGuitar().then(play)
  stopLast = () => {
    cancelled = true
    stops.forEach((stop) => stop())
  }
  return stopLast
}
