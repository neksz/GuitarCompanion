import React from 'react'
import { EXERCISES, mixUps, type EarExercise } from '../../../../../shared/ear'
import type { IEarRecord } from '../../../../../shared/practice'

const DAYS = 7

const dayLabel = (day: string): string =>
  new Date(`${day}T12:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

/** What was played against what was answered, and how the last days went. */
export const EarProgress: React.FC<{
  exercise: EarExercise
  level: number
  record: IEarRecord
}> = ({ exercise, level, record }) => {
  const { levels } = EXERCISES[exercise]
  const ids = levels[level].items.map((i) => i.id)
  const worst = mixUps(record)
    .filter((m) => ids.includes(m.played))
    .slice(0, 3)
  const days = record.days.slice(-DAYS).reverse()
  const asked = ids.some((id) => record.items[id])
  const many = levels[level].length !== undefined

  return (
    <>
      <h2>Last practice</h2>
      <div className="ear-table">
        <table>
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">Level</th>
              <th scope="col">Right at first</th>
              {many && <th scope="col">Hearings each</th>}
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={`${d.day}-${d.level}`}>
                <td>{dayLabel(d.day)}</td>
                <td>{levels[d.level]?.label}</td>
                <td>
                  {d.right} of {d.asked} ({Math.round((d.right / d.asked) * 100)}%)
                </td>
                {many && <td>{(d.hearings / d.asked).toFixed(1)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {asked && (
        <>
          <h2>What you mix up</h2>
          <p className="panel-hint">
            {worst.length === 0
              ? 'Nothing so far.'
              : worst
                  .map((m) => `${m.played} taken for ${m.answered}: ${m.times} times`)
                  .join('. ')
                  .replace(/\b1 times/g, 'once')}
          </p>
          <div className="ear-table ear-matrix">
            <table>
              <thead>
                <tr>
                  <th scope="col">Played</th>
                  {ids.map((id) => (
                    <th key={id} scope="col">
                      {id}
                    </th>
                  ))}
                  <th scope="col">Time</th>
                </tr>
              </thead>
              <tbody>
                {ids.map((played) => {
                  const item = record.items[played]
                  const total = Object.values(item?.mixed ?? {}).reduce((sum, n) => sum + n, 0)
                  return (
                    <tr key={played}>
                      <th scope="row">{played}</th>
                      {ids.map((answered) => {
                        const times = item?.mixed[answered] ?? 0
                        return (
                          <td
                            key={answered}
                            className={times === 0 ? '' : played === answered ? 'right' : 'missed'}
                            style={{ '--part': times / (total || 1) } as React.CSSProperties}
                          >
                            {times || ''}
                          </td>
                        )
                      })}
                      <td>{item?.ms === undefined ? '' : `${(item.ms / 1000).toFixed(1)} s`}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="panel-hint">Columns are your first answers.</p>
        </>
      )}
    </>
  )
}
