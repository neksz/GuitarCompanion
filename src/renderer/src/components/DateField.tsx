import React, { useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { localDay, startOfWeek } from '../../../shared/planning'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
// Noon exists on every day, whatever happens to the clocks
const dateOf = (day: string): Date => new Date(`${day}T12:00:00`)

/** Days as YYYY-MM-DD. The calendar opens below the field. */
export const DateField: React.FC<{
  label: string
  value: string
  max: string
  onChange: (day: string) => void
}> = ({ label, value, max, onChange }) => {
  const [open, setOpen] = useState(false)
  const [month, setMonth] = useState(() => dateOf(`${value.slice(0, 8)}01`))

  const start = startOfWeek(month)
  const days = Array.from(
    { length: 42 },
    (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i, 12)
  )
  // Most months need five weeks, and an empty sixth one would only take space
  const weeks = days[35].getMonth() === month.getMonth() ? 6 : 5
  const turn = (by: number): void =>
    setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1, 12))
  const isLastMonth = localDay(month).slice(0, 7) >= max.slice(0, 7)

  return (
    <div className="tool-field">
      {label}
      <button
        type="button"
        className="field-input date-button"
        aria-expanded={open}
        aria-label={`${label}: ${dateOf(value).toLocaleDateString()}`}
        onClick={() => setOpen(!open)}
      >
        {value === max
          ? 'Today'
          : dateOf(value).toLocaleDateString(undefined, { dateStyle: 'medium' })}
        <CalendarDays size={16} />
      </button>
      {open && (
        <div className="date-picker">
          <div className="date-head">
            <button
              type="button"
              className="icon-btn ghost"
              aria-label="Month before"
              onClick={() => turn(-1)}
            >
              <ChevronLeft size={17} />
            </button>
            <strong aria-live="polite">
              {month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
            </strong>
            <button
              type="button"
              className="icon-btn ghost"
              aria-label="Month after"
              disabled={isLastMonth}
              onClick={() => turn(1)}
            >
              <ChevronRight size={17} />
            </button>
          </div>
          <div className="date-grid">
            {WEEKDAYS.map((d) => (
              <small key={d}>{d}</small>
            ))}
            {days.slice(0, weeks * 7).map((date) => {
              const day = localDay(date)
              return (
                <button
                  key={day}
                  type="button"
                  className={`${day === value ? 'on' : ''} ${date.getMonth() === month.getMonth() ? '' : 'other'}`}
                  aria-label={date.toLocaleDateString()}
                  aria-pressed={day === value}
                  disabled={day > max}
                  onClick={() => {
                    onChange(day)
                    setOpen(false)
                  }}
                >
                  {date.getDate()}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
