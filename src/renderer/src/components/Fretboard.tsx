import React, { useEffect, useRef, useState } from 'react'
import { noteName } from '../../../shared/music'

export interface FretMark {
  /** 0 is the lowest string. */
  string: number
  fret: number
  label?: string
  tone?: 'root' | 'note' | 'dim' | 'good' | 'bad'
  /** Sounding right now. */
  lit?: boolean
}

interface FretboardProps {
  /** Pitches, low string to high string. */
  tuning: number[]
  marks: FretMark[]
  frets?: number
  label: string
  onTap?: (string: number, fret: number) => void
  compact?: boolean
  /** Scrolls here when the neck is wider than the screen. */
  focusFret?: number
}

const FRET_W = 56
const OPEN_W = 46
const INLAYS = [3, 5, 7, 9, 15, 17, 19, 21]

/** The neck as a player sees it when looking down: the low string is at the bottom. */
export const Fretboard: React.FC<FretboardProps> = ({
  tuning,
  marks,
  frets = 15,
  label,
  onTap,
  compact = false,
  focusFret
}) => {
  const rowH = compact ? 17 : 30
  const radius = compact ? 8 : 12
  const width = OPEN_W + frets * FRET_W
  const neckH = tuning.length * rowH
  const height = neckH + 18
  const y = (string: number): number => (tuning.length - 1 - string) * rowH + rowH / 2
  const x = (fret: number): number =>
    fret === 0 ? OPEN_W - 16 : OPEN_W + (fret - 1) * FRET_W + FRET_W / 2
  const [plucked, setPlucked] = useState<{ string: number; fret: number; count: number }>()
  const tap = (string: number, fret: number): void => {
    setPlucked((p) => ({ string, fret, count: (p?.count ?? 0) + 1 }))
    onTap?.(string, fret)
  }
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = scroller.current
    if (!el || focusFret === undefined) return
    const at = ((OPEN_W + (focusFret - 0.5) * FRET_W) / width) * el.scrollWidth
    el.scrollTo({ left: at - el.clientWidth / 2 })
  }, [focusFret, width])
  const numbers = Array.from({ length: frets }, (_, i) => i + 1)

  return (
    <div className="fretboard-scroll" ref={scroller}>
      <svg
        className="fretboard"
        viewBox={`0 0 ${width} ${height}`}
        style={{
          minWidth: width * (compact ? 0.55 : 0.72),
          maxWidth: width * (compact ? 0.9 : 1.25)
        }}
        role="group"
        aria-label={label}
      >
        {numbers.map((fret) => (
          <React.Fragment key={fret}>
            <line
              className="fret-wire"
              x1={OPEN_W + fret * FRET_W}
              x2={OPEN_W + fret * FRET_W}
              y1={rowH / 2}
              y2={neckH - rowH / 2}
            />
            {(INLAYS.includes(fret) || fret % 12 === 0) && (
              <text className="fret-number" x={x(fret)} y={height - 3} textAnchor="middle">
                {fret}
              </text>
            )}
          </React.Fragment>
        ))}
        <line className="fret-nut" x1={OPEN_W} x2={OPEN_W} y1={rowH / 2} y2={neckH - rowH / 2} />
        {tuning.map((open, string) => (
          <React.Fragment key={string}>
            <line
              className="fret-string"
              x1={OPEN_W}
              x2={width}
              y1={y(string)}
              y2={y(string)}
              strokeWidth={2.4 - (string / tuning.length) * 1.6}
            />
            <text className="string-name" x={4} y={y(string) + 4}>
              {noteName(open)}
            </text>
          </React.Fragment>
        ))}
        {plucked && plucked.string < tuning.length && (
          <path
            key={plucked.count}
            className="fret-ring"
            // From the finger to the bridge, like a real string
            d={`M${plucked.fret === 0 ? OPEN_W : OPEN_W + plucked.fret * FRET_W} ${y(plucked.string)} Q${(OPEN_W + plucked.fret * FRET_W + width) / 2} ${y(plucked.string) + 12} ${width} ${y(plucked.string)}`}
            style={{ transformOrigin: `0 ${y(plucked.string)}px` }}
          />
        )}
        {marks
          .filter((m) => m.fret <= frets && m.string >= 0 && m.string < tuning.length)
          .map((m) => (
            <g
              key={`${m.string}-${m.fret}`}
              className={`fret-mark ${m.tone ?? 'note'} ${m.lit ? 'lit' : ''}`}
            >
              <circle cx={x(m.fret)} cy={y(m.string)} r={radius} />
              {m.label && (
                <text
                  x={x(m.fret)}
                  y={y(m.string) + (compact ? 3.5 : 4)}
                  textAnchor="middle"
                  fontSize={compact ? 10 : 12}
                >
                  {m.label}
                </text>
              )}
            </g>
          ))}
        {onTap &&
          tuning.flatMap((open, string) =>
            [0, ...numbers].map((fret) => (
              <rect
                key={`${string}-${fret}`}
                className="fret-tap"
                x={fret === 0 ? 0 : OPEN_W + (fret - 1) * FRET_W}
                y={y(string) - rowH / 2}
                width={fret === 0 ? OPEN_W : FRET_W}
                height={rowH}
                role="button"
                tabIndex={fret === 0 ? 0 : -1}
                aria-label={`String ${tuning.length - string} (${noteName(open)}), fret ${fret}`}
                onClick={() => tap(string, fret)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    tap(string, fret)
                  }
                  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                    e.preventDefault()
                    const next =
                      e.key === 'ArrowRight'
                        ? e.currentTarget.nextElementSibling
                        : e.currentTarget.previousElementSibling
                    if (next?.classList.contains('fret-tap')) (next as SVGElement).focus()
                  }
                }}
              />
            ))
          )}
      </svg>
    </div>
  )
}
