import React, { useEffect, useState } from 'react'

const BARS = 40
const EVERY_MS = 70

/** How loud the last moments were, so it is clear that something is being recorded. */
export const LevelMeter: React.FC<{ read: () => number }> = ({ read }) => {
  const [levels, setLevels] = useState<number[]>(() => Array(BARS).fill(0))
  useEffect(() => {
    const interval = setInterval(() => setLevels((l) => [...l.slice(1), read()]), EVERY_MS)
    return () => clearInterval(interval)
  }, [read])
  return (
    <div className="level-meter" aria-hidden="true">
      {levels.map((level, i) => (
        <span key={i} style={{ transform: `scaleY(${Math.max(0.04, level)})` }} />
      ))}
    </div>
  )
}
