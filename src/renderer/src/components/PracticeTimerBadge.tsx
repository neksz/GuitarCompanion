import React from 'react'
import { Clock, Pause } from 'lucide-react'
import { togglePracticePause, usePracticeTimer } from '../services/practiceTimer'
import { formatClock, formatDuration } from '../utils/format'

/** The running practice time. Tap it to pause or go on counting. */
export const PracticeTimerBadge: React.FC<{ totalBefore?: number }> = ({ totalBefore = 0 }) => {
  const { seconds, paused } = usePracticeTimer()
  const total = totalBefore ? `. In total ${formatDuration(totalBefore + seconds)}` : ''
  const hint = paused
    ? `Not counting${paused === 'idle' ? ', because nothing happened for a while' : ''}. Tap to go on`
    : 'Tap to pause'
  return (
    <button
      type="button"
      className={`pdf-timer-badge ${paused ? 'paused' : ''}`}
      onClick={togglePracticePause}
      title={`Practice time${total}. ${hint}`}
      aria-label={`Practice time ${formatClock(seconds)}. ${hint}`}
    >
      {paused ? <Pause size={12} /> : <Clock size={12} />}
      <span>{formatClock(seconds)}</span>
    </button>
  )
}
