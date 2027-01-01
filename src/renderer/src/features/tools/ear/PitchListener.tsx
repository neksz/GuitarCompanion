import React, { useEffect, useEffectEvent, useState } from 'react'
import { Mic } from 'lucide-react'
import { createNoteSettler, distanceInOctave } from '../../../../../shared/pitch'
import type { Microphone } from '../../../services/microphone'

const EVERY_MS = 40
/** How much of the past the line shows. */
const SHOWN_MS = 4000
const WIDTH = 600
const HEIGHT = 168
const RANGE = 6

interface Point {
  at: number
  /** Semitones from the target. */
  off: number
}

const y = (off: number): number => HEIGHT / 2 - (off / RANGE) * (HEIGHT / 2)

/** The line, lifted where there was no tone or it changed octave. */
function linePath(points: Point[], now: number): string {
  return points
    .map((p, i) => {
      const before = points[i - 1]
      const joined =
        before && p.at - before.at < EVERY_MS * 4 && Math.abs(p.off - before.off) < RANGE
      const x = WIDTH - ((now - p.at) / SHOWN_MS) * WIDTH
      return `${joined ? 'L' : 'M'}${x.toFixed(1)} ${y(p.off).toFixed(1)}`
    })
    .join('')
}

function describe(off: number): string {
  const cents = Math.round(Math.abs(off) * 100)
  if (cents <= 15) return 'On the note'
  const side = off > 0 ? 'high' : 'low'
  return cents <= 50 ? `${cents} cents ${side}` : `Too ${side}`
}

/** Listens for single notes and reports each one that is held. */
export const PitchListener: React.FC<{
  mic: Microphone | null
  active: boolean
  holdMs: number
  /** Time for the app's own sound to fade before listening. */
  waitMs: number
  /** Draws how close the voice is to this note, in any octave. */
  target?: number
  onNote: (pitch: number) => void
}> = ({ mic, active, holdMs, waitMs, target, onNote }) => {
  const [trail, setTrail] = useState<{ points: Point[]; now: number }>({ points: [], now: 0 })
  const report = useEffectEvent(onNote)

  useEffect(() => {
    if (!mic || !active) return
    const settle = createNoteSettler(holdMs)
    let points: Point[] = []
    let interval: ReturnType<typeof setInterval> | undefined
    const timer = setTimeout(() => {
      interval = setInterval(() => {
        const now = performance.now()
        const pitch = mic.read()
        if (target !== undefined) {
          points = points.filter((p) => now - p.at < SHOWN_MS)
          if (pitch !== null) points.push({ at: now, off: distanceInOctave(pitch, target) })
          setTrail({ points: [...points], now })
        }
        const note = settle(pitch, now)
        if (note !== null) report(note)
      }, EVERY_MS)
    }, waitMs)
    return () => {
      clearTimeout(timer)
      clearInterval(interval)
    }
  }, [mic, active, holdMs, waitMs, target])

  const latest = trail.points.at(-1)
  const sounding = active && latest && trail.now - latest.at < 200
  return (
    <div className="pitch-listener">
      <p className={`pitch-status ${mic && active ? 'on' : ''}`}>
        <Mic size={16} aria-hidden />
        {!mic ? 'Turning the microphone on' : active ? 'Listening' : 'Listen first'}
        {target !== undefined && sounding && <span>{describe(latest.off)}</span>}
      </p>
      {target !== undefined && (
        <svg
          className="pitch-line"
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="img"
          aria-label="Your pitch against the wanted note"
        >
          {/* Anywhere in here counts as right */}
          <rect x={0} width={WIDTH} y={y(0.5)} height={y(-0.5) - y(0.5)} />
          <line x1={0} x2={WIDTH} y1={y(0)} y2={y(0)} />
          <path d={linePath(trail.points, trail.now)} />
        </svg>
      )}
    </div>
  )
}
