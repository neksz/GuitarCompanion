import React, { useState } from 'react'
import { History, ListChecks, Play, Target } from 'lucide-react'
import type { IGuitarTab } from '../../../../shared/types'
import { dueForReview, secondsThisWeek } from '../../../../shared/planning'
import { Presence } from '../../components/Presence'
import { goTo } from '../../services/navigation'
import { useRecords } from '../../services/practiceStore'
import { startRoutine, useRoutineRun } from '../../services/routineRunner'
import { openTab } from '../../services/viewerStore'
import { titleOf } from '../../../../shared/tabName'
import { GoalModal } from './SmallForms'
import { routineForToday, routineMinutes, useGoal, useSessions } from './usePlan'

/** Where to go on, at the top of the library. Shows only what there is. */
export const ContinueStrip: React.FC<{ tabs: IGuitarTab[] }> = ({ tabs }) => {
  const [goalOpen, setGoalOpen] = useState(false)
  const sessions = useSessions()
  const goal = useGoal()
  const routine = routineForToday(useRecords('routine'))
  const running = useRoutineRun((s) => !!s.routine)
  const due = dueForReview(tabs).length

  let last: IGuitarTab | undefined
  for (const tab of tabs) {
    const opened = tab.attributes?.lastAccessed
    if (opened && opened > (last?.attributes?.lastAccessed ?? '')) last = tab
  }
  const resume = useRecords('resume', last?.id ?? null)[0]
  const minutes = Math.round(secondsThisWeek(sessions) / 60)
  if (!last && !routine && !goal) return null

  const place =
    resume?.loop?.label ?? (resume?.page && resume.page > 1 ? `Page ${resume.page}` : null)

  return (
    <div className="continue-strip">
      {last && (
        <button type="button" className="continue-card" onClick={() => last && openTab(last)}>
          <Play size={18} />
          <span>
            <small>Continue</small>
            <strong>{titleOf(last)}</strong>
            {place && <em>{place}</em>}
          </span>
        </button>
      )}
      {routine && !running && (
        <button type="button" className="continue-card" onClick={() => startRoutine(routine)}>
          <ListChecks size={18} />
          <span>
            <small>Today&apos;s routine</small>
            <strong>{routine.name}</strong>
            <em>{routineMinutes(routine)} min</em>
          </span>
        </button>
      )}
      {due > 0 && (
        <button type="button" className="continue-card" onClick={() => goTo('learning')}>
          <History size={18} />
          <span>
            <small>Due for review</small>
            <strong>
              {due} {due === 1 ? 'song' : 'songs'}
            </strong>
          </span>
        </button>
      )}
      <button type="button" className="continue-card" onClick={() => setGoalOpen(true)}>
        <Target size={18} />
        <span>
          <small>This week</small>
          <strong>{goal ? `${minutes} of ${goal} min` : `${minutes} min`}</strong>
          {goal ? (
            <progress max={goal} value={Math.min(minutes, goal)} aria-label="Weekly goal" />
          ) : (
            <em>Set a goal</em>
          )}
        </span>
      </button>
      <Presence>{goalOpen && <GoalModal onClose={() => setGoalOpen(false)} />}</Presence>
    </div>
  )
}
