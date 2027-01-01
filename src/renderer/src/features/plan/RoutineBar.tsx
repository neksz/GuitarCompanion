import React, { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Pause, Play, SkipForward, X } from 'lucide-react'
import {
  nextBlock,
  stopRoutine,
  toggleRoutinePause,
  useRoutineRun
} from '../../services/routineRunner'
import { formatClock, formatDuration } from '../../utils/format'

/** Stays on top of everything while a routine is running. */
export const RoutineBar: React.FC = () => {
  const { routine, index, elapsed, before, paused, done } = useRoutineRun()
  // Fullscreen shows only what is inside the fullscreen element
  const [container, setContainer] = useState<Element>(document.body)
  useEffect(() => {
    const update = (): void => setContainer(document.fullscreenElement || document.body)
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])

  if (!routine) return null
  const block = routine.blocks[index]
  const left = block.minutes * 60 - elapsed
  const isLast = index === routine.blocks.length - 1

  return createPortal(
    <div
      className={`routine-bar ${left <= 0 && !done ? 'over' : ''}`}
      role="region"
      aria-label={`Routine ${routine.name}`}
    >
      {done ? (
        <span className="routine-bar-title" role="status">
          {routine.name} done, {formatDuration(before)}
        </span>
      ) : (
        <>
          <button
            type="button"
            className="icon-btn ghost"
            onClick={toggleRoutinePause}
            aria-label={paused ? 'Continue the routine' : 'Pause the routine'}
          >
            {paused ? <Play size={17} /> : <Pause size={17} />}
          </button>
          <span className="routine-bar-title">
            {block.title}
            <small>
              {index + 1} of {routine.blocks.length}
            </small>
          </span>
          <span className="routine-bar-time">
            {left > 0 ? formatClock(left) : `+${formatClock(-left)}`}
          </span>
          <button
            type="button"
            className={`btn btn-small ${left <= 0 ? 'btn-primary' : 'btn-quiet'}`}
            onClick={nextBlock}
          >
            {isLast ? 'Finish' : 'Next'} <SkipForward size={14} />
          </button>
        </>
      )}
      <button
        type="button"
        className="icon-btn ghost"
        onClick={stopRoutine}
        aria-label={done ? 'Close' : 'Stop the routine'}
      >
        <X size={17} />
      </button>
    </div>,
    container
  )
}
