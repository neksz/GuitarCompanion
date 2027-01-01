import React, { useEffect, useRef } from 'react'
import type { IPlaySession } from '../../../../shared/types'
import { practiceCalendar } from '../../../../shared/planning'
import { formatDuration } from '../../utils/format'

const WEEKS = 53
const date = (day: string): Date => new Date(`${day}T12:00:00`)

/** One square per day over the last year. */
export const PracticeCalendar: React.FC<{ sessions: IPlaySession[] }> = ({ sessions }) => {
  const weeks = practiceCalendar(sessions, WEEKS)
  const scroller = useRef<HTMLDivElement>(null)
  // The current week is at the end, and has to be in view on small screens
  useEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth
  }, [])
  const days = weeks.flat().filter((d) => d.seconds > 0).length
  return (
    <>
      <div className="calendar-scroll" ref={scroller}>
        <div
          className="calendar"
          role="img"
          aria-label={`Practiced on ${days} days of the last year`}
        >
          {weeks.map((week, i) => {
            const first = date(week[0].day)
            const before = i > 0 ? date(weeks[i - 1][0].day) : null
            return (
              <div key={week[0].day} className="calendar-week">
                <span className="calendar-month">
                  {before && before.getMonth() !== first.getMonth()
                    ? first.toLocaleDateString(undefined, { month: 'short' })
                    : ''}
                </span>
                {week.map((d) => (
                  <span
                    key={d.day}
                    className={`calendar-day level-${d.level}`}
                    title={`${date(d.day).toLocaleDateString()}: ${d.seconds ? formatDuration(d.seconds) : 'nothing'}`}
                  />
                ))}
              </div>
            )
          })}
        </div>
      </div>
      <div className="calendar-legend">
        <span className="calendar-day level-1" /> under 10 min
        <span className="calendar-day level-2" /> 10
        <span className="calendar-day level-3" /> 30
        <span className="calendar-day level-4" /> an hour or more
      </div>
    </>
  )
}
