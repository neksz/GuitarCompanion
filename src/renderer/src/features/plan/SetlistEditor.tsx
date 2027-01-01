import React, { useState } from 'react'
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react'
import type { IGuitarTab } from '../../../../shared/types'
import type { ISetlistRecord } from '../../../../shared/practice'
import { Modal } from '../../components/Modal'
import { newId, saveRecord } from '../../services/practiceStore'
import { moveItem, titleOf } from './planHelpers'

export const SetlistEditor: React.FC<{
  setlist: ISetlistRecord | null
  tabs: IGuitarTab[]
  onClose: () => void
}> = ({ setlist, tabs, onClose }) => {
  const [name, setName] = useState(setlist?.name ?? '')
  const [fids, setFids] = useState<string[]>(setlist?.fids ?? [])
  const byId = new Map(tabs.map((t) => [t.id, t]))
  const others = tabs
    .filter((t) => !fids.includes(t.id))
    .sort((a, b) => titleOf(a).localeCompare(titleOf(b)))

  const save = (e: React.FormEvent): void => {
    e.preventDefault()
    void saveRecord({
      id: setlist?.id ?? newId(),
      kind: 'setlist',
      name: name.trim() || 'My setlist',
      fids
    })
    onClose()
  }

  return (
    <Modal label="Setlist" onClose={onClose} width={520} closeOnBackdrop={false}>
      <form onSubmit={save} className="plan-form">
        <div className="modal-header">
          <h3 className="modal-title">{setlist ? 'Edit setlist' : 'New setlist'}</h3>
        </div>
        <div className="modal-body">
          <label className="tool-field">
            Name
            <input
              className="field-input"
              value={name}
              placeholder="My setlist"
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <ol className="block-list">
            {fids.map((fid, i) => {
              const title = byId.has(fid) ? titleOf(byId.get(fid)!) : 'Deleted tab'
              return (
                <li key={fid} className="block-row">
                  <span className="section-name">
                    {i + 1}. {title}
                  </span>
                  <button
                    type="button"
                    className="icon-btn ghost"
                    onClick={() => setFids(moveItem(fids, i, -1))}
                    aria-label={`Move ${title} up`}
                  >
                    <ArrowUp size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn ghost"
                    onClick={() => setFids(moveItem(fids, i, 1))}
                    aria-label={`Move ${title} down`}
                  >
                    <ArrowDown size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn ghost"
                    onClick={() => setFids(fids.filter((f) => f !== fid))}
                    aria-label={`Remove ${title}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </li>
              )
            })}
          </ol>
          <select
            className="field-input"
            aria-label="Add a song"
            value=""
            onChange={(e) => setFids([...fids, e.target.value])}
          >
            <option value="" disabled>
              Add a song…
            </option>
            {others.map((t) => (
              <option key={t.id} value={t.id}>
                {titleOf(t)}
              </option>
            ))}
          </select>
        </div>
        <div className="modal-actions in-form">
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={fids.length === 0}>
            Save
          </button>
        </div>
      </form>
    </Modal>
  )
}
