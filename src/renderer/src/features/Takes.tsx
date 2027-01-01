import React, { useEffect, useRef, useState } from 'react'
import { Circle, Loader2, Play, Square, Trash2 } from 'lucide-react'
import type { ITakeRecord } from '../../../shared/practice'
import { useRecords } from '../services/practiceStore'
import { setPracticeBusy } from '../services/practiceTimer'
import {
  deleteTake,
  keepTake,
  readTake,
  recordingError,
  startRecording,
  type IRecording
} from '../services/recorder'
import { formatClock } from '../utils/format'

/** Recordings that belong to no tab. */
export const FREE_TAKES = 'practice:recorder'

const messageOf = (err: unknown): string => (err instanceof Error ? err.message : String(err))

/** A recording with its own player. The address is released when it leaves the screen. */
const BlobAudio: React.FC<{ blob: Blob; autoPlay?: boolean }> = ({ blob, autoPlay }) => {
  const ref = useRef<HTMLAudioElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const url = URL.createObjectURL(blob)
    el.src = url
    return () => {
      el.removeAttribute('src')
      URL.revokeObjectURL(url)
    }
  }, [blob])
  return <audio ref={ref} controls autoPlay={autoPlay} className="take-audio" />
}

const TakeItem: React.FC<{ take: ITakeRecord }> = ({ take }) => {
  const [blob, setBlob] = useState<Blob | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const run = async (action: () => Promise<void>): Promise<void> => {
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (err) {
      setError(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="section-item">
      <div className="section-row">
        <button
          type="button"
          className="section-go"
          disabled={busy}
          onClick={() => run(async () => setBlob(blob ? null : await readTake(take)))}
        >
          {busy ? <Loader2 size={14} className="spin-icon" /> : <Play size={14} />}
          <span className="section-name">{take.name}</span>
          <span className="section-detail">
            {formatClock(take.seconds)}, {new Date(take.createdAt).toLocaleDateString()}
          </span>
        </button>
        <button
          type="button"
          className="icon-btn ghost"
          aria-label={`Delete ${take.name}`}
          disabled={busy}
          onClick={() => {
            if (window.confirm(`Delete "${take.name}"? This can't be undone.`)) {
              void run(() => deleteTake(take))
            }
          }}
        >
          <Trash2 size={15} />
        </button>
      </div>
      {blob && <BlobAudio blob={blob} autoPlay />}
      {error && <p className="tool-wrong">{error}</p>}
    </li>
  )
}

/** Record, listen back, and keep the good ones with the song. */
export const Takes: React.FC<{ fid: string }> = ({ fid }) => {
  const takes = [...useRecords('take', fid)].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const session = useRef<Awaited<ReturnType<typeof startRecording>> | null>(null)
  const [state, setState] = useState<'idle' | 'starting' | 'recording' | 'saving'>('idle')
  const [seconds, setSeconds] = useState(0)
  const [recording, setRecording] = useState<IRecording | null>(null)
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const gone = useRef(false)

  // Leaving this page turns the microphone off
  useEffect(() => {
    gone.current = false
    return () => {
      gone.current = true
      session.current?.cancel()
      session.current = null
      setPracticeBusy('recording', false)
    }
  }, [])

  useEffect(() => {
    if (state !== 'recording') return
    const interval = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(interval)
  }, [state])

  const start = async (): Promise<void> => {
    setError('')
    setState('starting')
    try {
      const started = await startRecording()
      if (gone.current) return started.cancel()
      session.current = started
      setRecording(null)
      setSeconds(0)
      setState('recording')
      setPracticeBusy('recording', true)
    } catch (err) {
      setError(recordingError(err))
      setState('idle')
    }
  }
  const stop = async (): Promise<void> => {
    const result = await session.current?.stop()
    session.current = null
    setPracticeBusy('recording', false)
    if (result) setRecording(result)
    setState('idle')
  }
  const keep = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    if (!recording) return
    setState('saving')
    setError('')
    try {
      await keepTake(fid, recording, name.trim() || `Take ${takes.length + 1}`)
      setRecording(null)
      setName('')
    } catch (err) {
      // The recording stays, so saving can be tried again
      setError(messageOf(err))
    } finally {
      setState('idle')
    }
  }

  return (
    <div className="takes">
      {state === 'recording' ? (
        <button type="button" className="btn btn-danger" onClick={stop}>
          <Square size={15} /> Stop, {formatClock(seconds)}
        </button>
      ) : (
        !recording && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={start}
            disabled={state === 'starting'}
          >
            <Circle size={15} /> Record
          </button>
        )
      )}
      {recording && state !== 'recording' && (
        <form className="section-form" onSubmit={keep}>
          <BlobAudio blob={recording.blob} />
          <input
            className="field-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={`Take ${takes.length + 1}`}
            aria-label="Name of the recording"
          />
          <div className="tool-actions">
            <button type="submit" className="btn btn-primary btn-small" disabled={state !== 'idle'}>
              {state === 'saving' ? 'Saving…' : 'Keep'}
            </button>
            <button
              type="button"
              className="btn btn-quiet btn-small"
              disabled={state !== 'idle'}
              onClick={() => setRecording(null)}
            >
              Throw away
            </button>
          </div>
        </form>
      )}
      {error && <p className="tool-wrong">{error}</p>}
      {takes.length > 0 ? (
        <ul className="section-list">
          {takes.map((take) => (
            <TakeItem key={take.id} take={take} />
          ))}
        </ul>
      ) : (
        <p className="panel-hint">Recordings you keep are saved to your MEGA folder.</p>
      )}
    </div>
  )
}
