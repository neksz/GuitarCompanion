import React from 'react'

/** Gauges of a standard set, low E to high e, scaled down for the screen. */
const GAUGES = [2.6, 2.1, 1.7, 1.3, 1, 0.8]

/** A single vibrating string. Stretches to the width of its container. */
export const PluckedString: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    className={`plucked-string ${className}`}
    viewBox="0 0 200 12"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    <path d="M0 6 Q100 12 200 6" />
  </svg>
)

/** Six strings strummed low to high. The app's loading indicator. */
export const StrumLoader: React.FC<{ label: string; detail?: string }> = ({ label, detail }) => (
  <div className="strum-loader" role="status">
    <div className="strum-strings" aria-hidden="true">
      {GAUGES.map((gauge, i) => (
        <svg
          key={gauge}
          className="plucked-string"
          viewBox="0 0 200 12"
          preserveAspectRatio="none"
          style={
            {
              strokeWidth: gauge,
              '--string-delay': `${i * 55}ms`,
              '--string-ring': `${1100 - i * 90}ms`
            } as React.CSSProperties
          }
        >
          <path d="M0 6 Q100 12 200 6" />
        </svg>
      ))}
    </div>
    <p className="strum-label">{label}</p>
    {detail && <p className="strum-detail">{detail}</p>}
  </div>
)

/** Shown while the code for a full screen is still downloading. */
export const ScreenPending: React.FC = () => (
  <div className="screen-pending">
    <StrumLoader label="Loading" />
  </div>
)
