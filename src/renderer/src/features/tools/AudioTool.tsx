import React, { useEffect, useRef, useState } from 'react'
import { ArrowLeft, FileAudio, Pause, Play, Plus, Trash2, Upload } from 'lucide-react'
import { Slider } from '../../components/Slider'
import { Stepper } from '../../components/Stepper'
import { confirmDelete } from '../../services/dialogs'
import { localDb } from '../../services/localDb'
import { newId } from '../../services/practiceStore'
import { formatClock } from '../../utils/format'

interface IAudioLoop {
  id: string
  name: string
  from: number
  to: number
}

interface IAudioFile {
  id: string
  name: string
  blob: Blob
  addedAt: number
  /** Percent. */
  speed: number
  loops: IAudioLoop[]
}

const Player: React.FC<{ file: IAudioFile; onChange: (file: IAudioFile) => void }> = ({
  file,
  onChange
}) => {
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [length, setLength] = useState(0)
  const [from, setFrom] = useState<number | null>(null)
  const [to, setTo] = useState<number | null>(null)
  const [name, setName] = useState('')
  const [broken, setBroken] = useState(false)

  useEffect(() => {
    const el = audio.current
    if (!el) return
    const url = URL.createObjectURL(file.blob)
    el.src = url
    return () => {
      el.pause()
      el.removeAttribute('src')
      URL.revokeObjectURL(url)
    }
  }, [file.blob])

  useEffect(() => {
    if (!audio.current) return
    audio.current.preservesPitch = true
    // The default rate is what a newly loaded file starts with
    audio.current.defaultPlaybackRate = file.speed / 100
    audio.current.playbackRate = file.speed / 100
  }, [file.speed])

  // Checked on every frame: the element's own time updates come too seldom for a tight loop
  useEffect(() => {
    if (!playing) return
    let frame = 0
    const check = (): void => {
      const el = audio.current
      if (el) {
        if (from !== null && to !== null && (el.currentTime >= to || el.currentTime < from - 0.5)) {
          el.currentTime = from
        }
        setTime(el.currentTime)
      }
      frame = requestAnimationFrame(check)
    }
    check()
    return () => cancelAnimationFrame(frame)
  }, [playing, from, to])

  const seek = (seconds: number): void => {
    if (audio.current) audio.current.currentTime = seconds
    setTime(seconds)
  }
  const toggle = (): void => {
    const el = audio.current
    if (!el) return
    if (el.paused) el.play().catch(() => setBroken(true))
    else el.pause()
  }
  const clearLoop = (): void => {
    setFrom(null)
    setTo(null)
  }
  const hasLoop = from !== null && to !== null
  const percent = (seconds: number): string => `${length ? (seconds / length) * 100 : 0}%`

  return (
    <div className="audio-player">
      <audio
        ref={audio}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          // A loop up to the very end
          if (from !== null && to !== null) {
            seek(from)
            void audio.current?.play()
          }
        }}
        onLoadedMetadata={(e) => setLength(e.currentTarget.duration)}
        onError={() => setBroken(true)}
      />
      {broken && <p className="tool-wrong">This file can&apos;t be played here.</p>}
      <div className="audio-track">
        {from !== null && (
          <span
            className="audio-loop"
            style={{ left: percent(from), width: percent((to ?? Math.max(time, from)) - from) }}
          />
        )}
        <Slider
          min={0}
          max={length || 1}
          step={0.05}
          value={time}
          onChange={seek}
          aria-label="Position"
          aria-valuetext={formatClock(time)}
        />
      </div>
      <div className="audio-times">
        <span>{formatClock(time)}</span>
        {from !== null && (
          <span>
            Loop {formatClock(from)} to {to === null ? '…' : formatClock(to)}
          </span>
        )}
        <span>{formatClock(length)}</span>
      </div>
      <div className="tool-actions">
        <button type="button" className="btn btn-primary" onClick={toggle} disabled={broken}>
          {playing ? (
            <Pause size={16} className="icon-swap" />
          ) : (
            <Play size={16} className="icon-swap" />
          )}{' '}
          {playing ? 'Pause' : 'Play'}
        </button>
        <button
          type="button"
          className="btn btn-quiet"
          onClick={() => {
            setFrom(time)
            setTo(null)
          }}
        >
          Loop from here
        </button>
        <button
          type="button"
          className="btn btn-quiet"
          disabled={from === null || time <= from + 0.3}
          onClick={() => setTo(time)}
        >
          Loop to here
        </button>
        {from !== null && (
          <button type="button" className="link-btn" onClick={clearLoop}>
            Clear loop
          </button>
        )}
      </div>
      <div className="tool-narrow">
        <Stepper
          label="Speed"
          unit="%"
          value={file.speed}
          min={25}
          max={150}
          step={5}
          onChange={(speed) => onChange({ ...file, speed })}
        />
      </div>
      {hasLoop && (
        <form
          className="tool-actions"
          onSubmit={(e) => {
            e.preventDefault()
            const loop = {
              id: newId(),
              name: name.trim() || `Loop ${file.loops.length + 1}`,
              from,
              to
            }
            onChange({ ...file, loops: [...file.loops, loop] })
            setName('')
          }}
        >
          <input
            className="field-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name, for example Solo"
            aria-label="Loop name"
          />
          <button type="submit" className="btn btn-quiet btn-small">
            <Plus size={14} /> Save loop
          </button>
        </form>
      )}
      <ul className="section-list">
        {file.loops.map((loop) => (
          <li key={loop.id} className="section-item section-row">
            <button
              type="button"
              className="section-go"
              onClick={() => {
                setFrom(loop.from)
                setTo(loop.to)
                seek(loop.from)
              }}
            >
              <Play size={14} />
              <span className="section-name">{loop.name}</span>
              <span className="section-detail">
                {formatClock(loop.from)} to {formatClock(loop.to)}
              </span>
            </button>
            <button
              type="button"
              className="icon-btn ghost"
              aria-label={`Delete ${loop.name}`}
              onClick={() =>
                onChange({ ...file, loops: file.loops.filter((l) => l.id !== loop.id) })
              }
            >
              <Trash2 size={15} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** The user's own recordings, slower at the same pitch. Files stay on this device. */
export const AudioTool: React.FC = () => {
  const [files, setFiles] = useState<IAudioFile[] | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const open = files?.find((f) => f.id === openId)

  useEffect(() => {
    localDb
      .all<IAudioFile>('audio')
      .then((all) => setFiles(all.sort((a, b) => b.addedAt - a.addedAt)))
      .catch(() => setFiles([]))
  }, [])

  const save = (file: IAudioFile): void => {
    setFiles((list) => {
      const rest = list ?? []
      return rest.some((f) => f.id === file.id)
        ? rest.map((f) => (f.id === file.id ? file : f))
        : [file, ...rest]
    })
    localDb
      .set('audio', file.id, file)
      .catch(() => setError('Not enough space on this device. The file is gone when you leave.'))
  }

  const add = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const chosen = e.target.files?.[0]
    e.target.value = ''
    if (!chosen) return
    const file: IAudioFile = {
      id: newId(),
      name: chosen.name.replace(/\.[^.]+$/, ''),
      blob: chosen,
      addedAt: Date.now(),
      speed: 75,
      loops: []
    }
    save(file)
    setOpenId(file.id)
  }

  if (open) {
    return (
      <>
        <button type="button" className="link-btn" onClick={() => setOpenId(null)}>
          <ArrowLeft size={14} /> All audio files
        </button>
        <h2>{open.name}</h2>
        {error && <p className="tool-wrong">{error}</p>}
        <Player key={open.id} file={open} onChange={save} />
      </>
    )
  }

  return (
    <>
      <p className="panel-hint">
        Files and loops stay on this device only. They are not uploaded to MEGA.
      </p>
      <label className="btn btn-primary">
        <Upload size={16} /> Open an audio file
        <input type="file" accept="audio/*,video/mp4" className="visually-hidden" onChange={add} />
      </label>
      <ul className="section-list">
        {files?.map((file) => (
          <li key={file.id} className="section-item section-row">
            <button type="button" className="section-go" onClick={() => setOpenId(file.id)}>
              <FileAudio size={16} />
              <span className="section-name">{file.name}</span>
              <span className="section-detail">{file.speed}%</span>
            </button>
            <button
              type="button"
              className="icon-btn ghost"
              aria-label={`Remove ${file.name} from this device`}
              onClick={async () => {
                const sure = await confirmDelete(
                  'Remove audio file',
                  `Remove "${file.name}" and its loops from this device?`,
                  'Remove'
                )
                if (!sure) return
                setFiles((list) => (list ?? []).filter((f) => f.id !== file.id))
                void localDb.delete('audio', file.id)
              }}
            >
              <Trash2 size={15} />
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
