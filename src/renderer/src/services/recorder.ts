import { RECORDING_PREFIX } from '../../../shared/megaFolder'
import type { ITakeRecord } from '../../../shared/practice'
import { api } from './api'
import { audioContext } from './guitarSound'
import { newId, removeRecord, saveRecord } from './practiceStore'

const TYPES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus']

export interface IRecording {
  blob: Blob
  seconds: number
}

/** Starts recording. Resolves once the microphone is on. */
export async function startRecording(): Promise<{
  stop: () => Promise<IRecording>
  /** Also turns the microphone off. */
  cancel: () => void
  /** How loud it is right now, from 0 to 1. */
  level: () => number
}> {
  const stream = await navigator.mediaDevices.getUserMedia({
    // These are made for speech, and cut off or pump the sound of a guitar
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
  })
  const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t))
  const recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 128_000 })
  const parts: Blob[] = []
  const startedAt = performance.now()
  const source = audioContext().createMediaStreamSource(stream)
  const analyser = source.context.createAnalyser()
  analyser.fftSize = 2048
  source.connect(analyser)
  const samples = new Float32Array(analyser.fftSize)
  const level = (): number => {
    analyser.getFloatTimeDomainData(samples)
    const mean = samples.reduce((sum, s) => sum + s * s, 0) / samples.length
    // Quiet playing should still be seen to arrive
    return Math.min(1, 1.6 * mean ** 0.25 - 0.1)
  }
  const release = (): void => {
    source.disconnect()
    stream.getTracks().forEach((track) => track.stop())
  }
  recorder.ondataavailable = (e) => parts.push(e.data)
  const finished = new Promise<IRecording>((resolve) => {
    recorder.onstop = () => {
      release()
      resolve({
        blob: new Blob(parts, { type: recorder.mimeType }),
        seconds: (performance.now() - startedAt) / 1000
      })
    }
  })
  recorder.start(1000)
  const stop = (): Promise<IRecording> => {
    if (recorder.state !== 'inactive') recorder.stop()
    return finished
  }
  return { stop, cancel: () => void stop(), level }
}

export const recordingError = (err: unknown): string => {
  const name = err instanceof Error ? err.name : ''
  if (name === 'NotAllowedError') return 'The app is not allowed to use the microphone.'
  if (name === 'NotFoundError') return 'No microphone found.'
  return 'Recording is not possible here.'
}

const extension = (type: string): string =>
  type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm'

/** Stores the recording in the MEGA folder, hidden from the library. */
export async function keepTake(fid: string, recording: IRecording, name: string): Promise<void> {
  const id = newId()
  const data = new Uint8Array(await recording.blob.arrayBuffer())
  const fileName = `${RECORDING_PREFIX}${id}.${extension(recording.blob.type)}`
  const res = await api.uploadData(fileName, data, {})
  if (!res.success || !res.id) throw new Error(res.error || 'Could not save the recording')
  await saveRecord({
    id,
    kind: 'take',
    fid,
    audioId: res.id,
    name,
    seconds: Math.round(recording.seconds),
    createdAt: new Date().toISOString()
  })
}

const mimeOf = (data: Uint8Array): string =>
  // WebM starts with this; everything else a browser records is fine as MP4 or Ogg
  data[0] === 0x1a ? 'audio/webm' : data[0] === 0x4f ? 'audio/ogg' : 'audio/mp4'

export async function readTake(take: ITakeRecord): Promise<Blob> {
  const res = await api.readFile(take.audioId)
  if (!res.success || !res.data) throw new Error(res.error || 'Could not load the recording')
  return new Blob([res.data], { type: mimeOf(res.data) })
}

export async function deleteTake(take: ITakeRecord): Promise<void> {
  const res = await api.deleteFile(take.audioId)
  // Already gone is as good as deleted
  if (!res.success && !/not found/i.test(res.error || '')) {
    throw new Error(res.error || 'Could not delete the recording')
  }
  await removeRecord(take)
}
