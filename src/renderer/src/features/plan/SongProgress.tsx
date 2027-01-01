import React from 'react'
import type { IGuitarTab } from '../../../../shared/types'
import { bestSpeed, type ISpeedEntry, type SectionProgress } from '../../../../shared/practice'
import { useRecords } from '../../services/practiceStore'
import { openTab } from '../../services/viewerStore'
import { titleOf } from '../../../../shared/tabName'

const STAGES: { id: SectionProgress; label: string }[] = [
  { id: 'memorized', label: 'memorized' },
  { id: 'speed', label: 'at speed' },
  { id: 'slow', label: 'slow' },
  { id: 'new', label: 'not started' }
]

/** How far each song is, from its sections and clean speeds. */
export const SongProgress: React.FC<{ tabs: IGuitarTab[] }> = ({ tabs }) => {
  const sections = useRecords('section')
  const songs = useRecords('song')
  const rows = tabs
    .map((tab) => {
      const own = sections.filter((s) => s.fid === tab.id)
      const speeds: ISpeedEntry[] = songs.find((s) => s.fid === tab.id)?.speeds ?? []
      return { tab, own, speeds }
    })
    .filter((r) => r.own.length > 0 || r.speeds.length > 0)
    .sort((a, b) =>
      (b.tab.attributes?.lastAccessed ?? '').localeCompare(a.tab.attributes?.lastAccessed ?? '')
    )

  if (rows.length === 0) {
    return (
      <p className="panel-hint">
        Mark sections in the practice panel of a tab, and their progress shows up here.
      </p>
    )
  }
  return (
    <ul className="progress-list">
      {rows.map(({ tab, own, speeds }) => {
        const counts = STAGES.map((stage) => ({
          ...stage,
          count: own.filter((s) => (s.progress ?? 'new') === stage.id).length
        })).filter((c) => c.count > 0)
        const best = bestSpeed(speeds)
        const first = speeds[0]?.bpm
        return (
          <li key={tab.id}>
            <button type="button" className="progress-song" onClick={() => openTab(tab)}>
              <strong>{titleOf(tab)}</strong>
              {counts.length > 0 && (
                <span className="progress-stages" aria-hidden>
                  {counts.map((c) => (
                    <span key={c.id} className={`stage-${c.id}`} style={{ flexGrow: c.count }} />
                  ))}
                </span>
              )}
              <small>
                {[
                  counts.length > 0 &&
                    `Sections: ${counts.map((c) => `${c.count} ${c.label}`).join(', ')}`,
                  best > 0 &&
                    (first && first < best
                      ? `Clean speed: from ${first} to ${best} BPM`
                      : `Clean speed: ${best} BPM`)
                ]
                  .filter(Boolean)
                  .join('. ')}
              </small>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
