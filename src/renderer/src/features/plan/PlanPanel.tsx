import React, { useState } from 'react'
import { NotebookPen, Pencil, Play, Plus, Trash2 } from 'lucide-react'
import type { IGuitarTab } from '../../../../shared/types'
import type { IRoutineRecord, ISetlistRecord } from '../../../../shared/practice'
import { dueForReview } from '../../../../shared/planning'
import { Presence } from '../../components/Presence'
import { confirmDelete } from '../../services/dialogs'
import { removeRecord, useRecords } from '../../services/practiceStore'
import { playSetlist, startRoutine } from '../../services/routineRunner'
import { openTab } from '../../services/viewerStore'
import { titleOf } from '../../../../shared/tabName'
import { RoutineEditor } from './RoutineEditor'
import { SetlistEditor } from './SetlistEditor'
import { LogPracticeModal } from './SmallForms'
import { routineMinutes } from './usePlan'

const Item: React.FC<{
  name: string
  detail: string
  onPlay: () => void
  onEdit: () => void
  onDelete: () => void
}> = ({ name, detail, onPlay, onEdit, onDelete }) => (
  <li className="section-item section-row">
    <button type="button" className="section-go" onClick={onPlay}>
      <Play size={14} />
      <span className="section-name">{name}</span>
      <span className="section-detail">{detail}</span>
    </button>
    <button type="button" className="icon-btn ghost" onClick={onEdit} aria-label={`Edit ${name}`}>
      <Pencil size={15} />
    </button>
    <button
      type="button"
      className="icon-btn ghost"
      onClick={async () => {
        if (await confirmDelete(`Delete "${name}"?`, 'Your tabs stay in the library.')) onDelete()
      }}
      aria-label={`Delete ${name}`}
    >
      <Trash2 size={15} />
    </button>
  </li>
)

type Dialog =
  | { kind: 'routine'; item: IRoutineRecord | null }
  | { kind: 'setlist'; item: ISetlistRecord | null }
  | { kind: 'log' }

/** Routines, setlists and songs to review, above the learning list. */
export const PlanPanel: React.FC<{ tabs: IGuitarTab[] }> = ({ tabs }) => {
  const routines = useRecords('routine')
  const setlists = useRecords('setlist')
  const due = dueForReview(tabs)
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [allDue, setAllDue] = useState(false)
  const ids = new Set(tabs.map((t) => t.id))
  const close = (): void => setDialog(null)

  return (
    <div className="plan-panel">
      <section>
        <header>
          <h3>Routines</h3>
          <button
            type="button"
            className="link-btn"
            onClick={() => setDialog({ kind: 'routine', item: null })}
          >
            <Plus size={13} /> New routine
          </button>
        </header>
        {routines.length === 0 && (
          <p className="panel-hint">
            Timed blocks with songs, sections or tools, one after another.
          </p>
        )}
        <ul className="section-list">
          {routines.map((r) => (
            <Item
              key={r.id}
              name={r.name}
              detail={`${routineMinutes(r)} min`}
              onPlay={() => startRoutine(r)}
              onEdit={() => setDialog({ kind: 'routine', item: r })}
              onDelete={() => removeRecord(r)}
            />
          ))}
        </ul>
        <button type="button" className="link-btn" onClick={() => setDialog({ kind: 'log' })}>
          <NotebookPen size={13} /> Log practice without a tab
        </button>
      </section>
      <section>
        <header>
          <h3>Setlists</h3>
          <button
            type="button"
            className="link-btn"
            onClick={() => setDialog({ kind: 'setlist', item: null })}
          >
            <Plus size={13} /> New setlist
          </button>
        </header>
        {setlists.length === 0 && (
          <p className="panel-hint">Songs in order, with next and previous while you play.</p>
        )}
        <ul className="section-list">
          {setlists.map((s) => {
            const count = s.fids.filter((id) => ids.has(id)).length
            return (
              <Item
                key={s.id}
                name={s.name}
                detail={`${count} ${count === 1 ? 'song' : 'songs'}`}
                onPlay={() => playSetlist(s, ids)}
                onEdit={() => setDialog({ kind: 'setlist', item: s })}
                onDelete={() => removeRecord(s)}
              />
            )
          })}
        </ul>
      </section>
      {due.length > 0 && (
        <section>
          <header>
            <h3>Due for review</h3>
          </header>
          <p className="panel-hint">Learned, and not opened for a month or longer.</p>
          <ul className="section-list">
            {due.slice(0, allDue ? undefined : 4).map((tab) => (
              <li key={tab.id} className="section-item section-row">
                <button type="button" className="section-go" onClick={() => openTab(tab)}>
                  <Play size={14} />
                  <span className="section-name">{titleOf(tab)}</span>
                </button>
              </li>
            ))}
          </ul>
          {due.length > 4 && (
            <button type="button" className="link-btn" onClick={() => setAllDue(!allDue)}>
              {allDue ? 'Show fewer' : `Show all ${due.length}`}
            </button>
          )}
        </section>
      )}
      <Presence>
        {dialog?.kind === 'routine' && (
          <RoutineEditor routine={dialog.item} tabs={tabs} onClose={close} />
        )}
      </Presence>
      <Presence>
        {dialog?.kind === 'setlist' && (
          <SetlistEditor setlist={dialog.item} tabs={tabs} onClose={close} />
        )}
      </Presence>
      <Presence>{dialog?.kind === 'log' && <LogPracticeModal onClose={close} />}</Presence>
    </div>
  )
}
