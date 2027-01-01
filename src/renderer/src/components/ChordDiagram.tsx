import React, { useState } from 'react'
import type { ChordShape } from '../../../shared/music'

const GAP = 15
const FRET = 18
const LEFT = 20
const TOP = 20

/** A chord box: the low string is on the left. */
export const ChordDiagram: React.FC<{
  shape: ChordShape
  label: string
  onClick?: () => void
}> = ({ shape, label, onClick }) => {
  const [strums, setStrums] = useState(0)
  const frets = shape.filter((f): f is number => !!f)
  const highest = Math.max(0, ...frets)
  const first = highest <= 4 ? 1 : Math.min(...frets)
  const rows = Math.max(4, highest - first + 1)
  const width = LEFT * 2 + (shape.length - 1) * GAP
  const bottom = TOP + rows * FRET
  const x = (string: number): number => LEFT + string * GAP
  return (
    <button
      type="button"
      className="chord-diagram"
      onClick={() => {
        setStrums(strums + 1)
        onClick?.()
      }}
      aria-label={label}
    >
      <svg
        key={strums}
        className={strums > 0 ? 'strummed' : ''}
        viewBox={`0 0 ${width} ${bottom + 6}`}
        width={width}
        height={bottom + 6}
        aria-hidden
      >
        {Array.from({ length: rows + 1 }, (_, i) => (
          <line
            key={i}
            x1={x(0)}
            x2={x(shape.length - 1)}
            y1={TOP + i * FRET}
            y2={TOP + i * FRET}
            className={i === 0 && first === 1 ? 'nut' : ''}
          />
        ))}
        {first > 1 && (
          <text x={LEFT - 9} y={TOP + FRET / 2 + 4} textAnchor="end" className="base-fret">
            {first}
          </text>
        )}
        {shape.map((fret, string) => (
          <React.Fragment key={string}>
            <line
              x1={x(string)}
              x2={x(string)}
              y1={TOP}
              y2={bottom}
              className={fret === null ? '' : 'string'}
              style={{ animationDelay: `${string * 30}ms` }}
            />
            {fret === null || fret === 0 ? (
              <text x={x(string)} y={TOP - 6} textAnchor="middle">
                {fret === null ? '×' : '○'}
              </text>
            ) : (
              <circle cx={x(string)} cy={TOP + (fret - first + 0.5) * FRET} r={5.5} />
            )}
          </React.Fragment>
        ))}
      </svg>
    </button>
  )
}
