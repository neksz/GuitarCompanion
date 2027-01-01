import { detectPitch, pitchWindow } from '../../../shared/pitch'
import { audioContext } from './guitarSound'

export interface Microphone {
  /** The pitch sounding right now, or null. */
  read: () => number | null
  close: () => void
}

/** For hearing single notes. Nothing is recorded. */
export async function openMicrophone(): Promise<Microphone> {
  const stream = await navigator.mediaDevices.getUserMedia({
    // These are made for speech, and cut off a held note
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
  })
  const context = audioContext()
  const source = context.createMediaStreamSource(stream)
  const analyser = context.createAnalyser()
  analyser.fftSize = 2 ** Math.ceil(Math.log2(pitchWindow(context.sampleRate)))
  source.connect(analyser)
  const samples = new Float32Array(analyser.fftSize)
  // Only as much as the lowest note needs, which keeps phones cool
  const latest = samples.subarray(-pitchWindow(context.sampleRate))
  return {
    read: () => {
      analyser.getFloatTimeDomainData(samples)
      return detectPitch(latest, context.sampleRate)
    },
    close: () => {
      source.disconnect()
      stream.getTracks().forEach((track) => track.stop())
    }
  }
}
