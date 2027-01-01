/** Finding out which single note is sounding, for singing and playing into the microphone. */

const MIN_HZ = 38
const MAX_HZ = 1200
/** How much of a repetition may be missing for it to count as a tone. */
const MAX_ERROR = 0.15
/** Quieter than this is the room and not a note. */
const MIN_LEVEL = 0.005

/** Samples needed for the lowest note: a window to compare, and the longest shift of it. */
export const pitchWindow = (sampleRate: number): number => Math.ceil(sampleRate / MIN_HZ) * 2 + 2

/** The pitch as a MIDI number with decimals, or null without a clear tone. This is the YIN method. */
export function detectPitch(samples: Float32Array, sampleRate: number): number | null {
  const longest = Math.min(Math.ceil(sampleRate / MIN_HZ), Math.floor(samples.length / 2) - 1)
  const shortest = Math.floor(sampleRate / MAX_HZ)
  const size = samples.length - longest - 1
  let energy = 0
  for (const s of samples) energy += s * s
  if (Math.sqrt(energy / samples.length) < MIN_LEVEL) return null

  // How different the sound is from itself a little later, compared to all shorter shifts
  const error = new Float32Array(longest + 1)
  error[0] = 1
  let sum = 0
  for (let shift = 1; shift <= longest; shift++) {
    let difference = 0
    for (let i = 0; i < size; i++) {
      const d = samples[i] - samples[i + shift]
      difference += d * d
    }
    sum += difference
    error[shift] = sum > 0 ? (difference * shift) / sum : 1
  }

  // The first good shift and not the best one, which may be a whole number of repetitions
  let shift = shortest
  while (shift < longest && error[shift] >= MAX_ERROR) shift++
  if (shift >= longest) return null
  while (shift + 1 < longest && error[shift + 1] < error[shift]) shift++

  // The true length lies between two samples
  const [before, at, after] = [error[shift - 1], error[shift], error[shift + 1]]
  const bend = before - 2 * at + after
  const exact = bend > 0 ? shift + (before - after) / (2 * bend) : shift
  return 69 + 12 * Math.log2(sampleRate / exact / 440)
}

/** Semitones from `target` to `pitch`, in whichever octave is closest: from -6 to 6. */
export function distanceInOctave(pitch: number, target: number): number {
  const up = (((pitch - target) % 12) + 12) % 12
  return up > 6 ? up - 12 : up
}

/** Short dropouts happen in the middle of a held note. */
const GAP_MS = 120
/** How far a held note may wander, in semitones. */
const WANDER = 0.6

/**
 * Turns a stream of pitches into notes that were held for `holdMs`. Returns each note once. The
 * same note again only counts after a pause.
 */
export function createNoteSettler(
  holdMs: number
): (pitch: number | null, now: number) => number | null {
  let run: { from: number; sum: number; count: number } | null = null
  let lastHeard = -Infinity
  let reported: number | null = null
  return (pitch, now) => {
    if (pitch === null) {
      if (now - lastHeard > GAP_MS) {
        run = null
        reported = null
      }
      return null
    }
    if (now - lastHeard > GAP_MS) {
      run = null
      reported = null
    }
    lastHeard = now
    if (!run || Math.abs(pitch - run.sum / run.count) > WANDER) {
      run = { from: now, sum: pitch, count: 1 }
      return null
    }
    run.sum += pitch
    run.count++
    if (now - run.from < holdMs) return null
    const note = run.sum / run.count
    if (reported !== null && Math.abs(distanceInOctave(note, reported)) < 0.7) return null
    reported = note
    return note
  }
}
