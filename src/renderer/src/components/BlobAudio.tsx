import React, { useEffect, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { formatClock } from '../utils/format'
import { Slider } from './Slider'

/** Plays a recording. The address is released when it leaves the screen. */
export const BlobAudio: React.FC<{
  blob: Blob
  /** Browsers leave the length out of the recordings they make. */
  seconds: number
  autoPlay?: boolean
}> = ({ blob, seconds, autoPlay }) => {
  const ref = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [length, setLength] = useState(seconds)
  const [broken, setBroken] = useState(false)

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

  const toggle = (): void => {
    const el = ref.current
    if (!el) return
    if (el.paused) el.play().catch(() => setBroken(true))
    else el.pause()
  }

  return (
    <div className="blob-audio">
      <audio
        ref={ref}
        autoPlay={autoPlay}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setTime(0)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration)) setLength(e.currentTarget.duration)
        }}
        onError={() => setBroken(true)}
      />
      {broken ? (
        <p className="tool-wrong">This recording can&apos;t be played here.</p>
      ) : (
        <>
          <button
            type="button"
            className="icon-btn"
            aria-label={playing ? 'Pause' : 'Play'}
            onClick={toggle}
          >
            {playing ? <Pause size={16} /> : <Play size={16} />}
          </button>
          <Slider
            min={0}
            max={Math.max(length, time, 0.1)}
            step={0.05}
            value={time}
            aria-label="Position"
            aria-valuetext={formatClock(time)}
            onChange={(t) => {
              if (ref.current) ref.current.currentTime = t
              setTime(t)
            }}
          />
          <span>
            {formatClock(time)} / {formatClock(Math.max(length, time))}
          </span>
        </>
      )}
    </div>
  )
}
