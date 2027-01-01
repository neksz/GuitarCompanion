import React from 'react'

/** Gauges of a standard set, low E to high e, scaled down for the screen. */
const GAUGES = [2.6, 2.1, 1.7, 1.3, 1, 0.8]

/** Six strings, still until `ringing`, then strummed low to high. */
export const Strings: React.FC<{ ringing: boolean }> = ({ ringing }) => (
  <>
    {GAUGES.map((gauge, i) => (
      <svg
        key={gauge}
        className={`plucked-string ${ringing ? '' : 'at-rest'}`}
        viewBox="0 0 200 12"
        preserveAspectRatio="none"
        aria-hidden="true"
        style={
          {
            strokeWidth: gauge,
            '--string-delay': `${i * 55}ms`,
            '--string-ring': `${1100 - i * 90}ms`
          } as React.CSSProperties
        }
      >
        <path d={ringing ? 'M0 6 Q100 12 200 6' : 'M0 6 L200 6'} />
      </svg>
    ))}
  </>
)
