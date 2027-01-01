import React, { useState } from 'react'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import type { IGuitarTab } from '../../../../shared/types'
import type { IRoutineBlock, IRoutineRecord } from '../../../../shared/practice'
import { Modal } from '../../components/Modal'
import { Stepper } from '../../components/Stepper'
import { newId, saveRecord, useRecords } from '../../services/practiceStore'
import { toolLabel, TOOLS } from '../tools/toolList'
import { moveItem, titleOf } from './planHelpers'

const DAYS = [
  [1, 'Mon'],
  [2, 'Tue'],
  [3, 'Wed'],
  [4, 'Thu'],
  [5, 'Fri'],
  [6, 'Sat'],
  [0, 'Sun']
] as const

interface RoutineEditorProps {
  routine: IRoutineRecord | null
  tabs: IGuitarTab[]
  onClose: () => void
}

const newBlock = (): IRoutineBlock => ({ id: newId(), title: 'Warm-up', minutes: 5 })

const BlockEditor: React.FC<{
  block: IRoutineBlock
  tabs: IGuitarTab[]
  onChange: (block: IRoutineBlock) => void
  onMove: (by: -1 | 1) => void
  onRemove: () => void
}> = ({ block, tabs, onChange, onMove, onRemove }) => {
  const sections = useRecords('section', block.fid ?? null)
  const tab = tabs.find((t) => t.id === block.fid)
  return (
    <li className="block-editor">
      <div className="block-row">
        <select
          className="field-input"
          aria-label="What to practice"
          value={block.fid ? `tab:${block.fid}` : block.tool ? `tool:${block.tool}` : ''}
          onChange={(e) => {
            const [kind, ...rest] = e.target.value.split(':')
            const id = rest.join(':')
            const base = { id: block.id, minutes: block.minutes }
            if (kind === 'tab') {
              const chosen = tabs.find((t) => t.id === id)
              onChange({ ...base, fid: id, title: chosen ? titleOf(chosen) : 'Song' })
            } else if (kind === 'tool') onChange({ ...base, tool: id, title: toolLabel(id) })
            else onChange({ ...base, title: 'Free practice' })
          }}
        >
          <option value="">Something else</option>
          <optgroup label="Tools">
            {TOOLS.map((t) => (
              <option key={t.id} value={`tool:${t.id}`}>
                {t.label}
              </option>
            ))}
          </optgroup>
          <optgroup label="Songs">
            {block.fid && !tab && (
              <option value={`tab:${block.fid}`}>{block.title} (deleted)</option>
            )}
            {tabs.map((t) => (
              <option key={t.id} value={`tab:${t.id}`}>
                {titleOf(t)}
              </option>
            ))}
          </optgroup>
        </select>
        <button
          type="button"
          className="icon-btn ghost"
          onClick={() => onMove(-1)}
          aria-label={`Move ${block.title} up`}
        >
          <ArrowUp size={15} />
        </button>
        <button
          type="button"
          className="icon-btn ghost"
          onClick={() => onMove(1)}
          aria-label={`Move ${block.title} down`}
        >
          <ArrowDown size={15} />
        </button>
        <button
          type="button"
          className="icon-btn ghost"
          onClick={onRemove}
          aria-label={`Remove ${block.title}`}
        >
          <Trash2 size={15} />
        </button>
      </div>
      {!block.fid && !block.tool && (
        <input
          className="field-input"
          aria-label="Name of this block"
          value={block.title}
          onChange={(e) => onChange({ ...block, title: e.target.value })}
        />
      )}
      {sections.length > 0 && (
        <select
          className="field-input"
          aria-label="Section"
          value={block.sectionId ?? ''}
          onChange={(e) => {
            const section = sections.find((s) => s.id === e.target.value)
            const song = tab ? titleOf(tab) : block.title
            onChange({
              ...block,
              sectionId: section?.id,
              title: section ? `${section.name}, ${song}` : song
            })
          }}
        >
          <option value="">Whole song</option>
          {sections.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      )}
      <Stepper
        label="Minutes"
        value={block.minutes}
        min={1}
        max={120}
        step={block.minutes >= 20 ? 5 : 1}
        onChange={(minutes) => onChange({ ...block, minutes })}
      />
    </li>
  )
}

export const RoutineEditor: React.FC<RoutineEditorProps> = ({ routine, tabs, onClose }) => {
  const [name, setName] = useState(routine?.name ?? '')
  const [days, setDays] = useState<number[]>(routine?.days ?? [])
  const [blocks, setBlocks] = useState<IRoutineBlock[]>(() => routine?.blocks ?? [newBlock()])
  const sorted = [...tabs].sort((a, b) => titleOf(a).localeCompare(titleOf(b)))
  const total = blocks.reduce((sum, b) => sum + b.minutes, 0)

  const save = (e: React.FormEvent): void => {
    e.preventDefault()
    void saveRecord({
      id: routine?.id ?? newId(),
      kind: 'routine',
      name: name.trim() || 'My routine',
      days,
      blocks: blocks.map((b) => ({ ...b, title: b.title.trim() || 'Free practice' }))
    })
    onClose()
  }

  return (
    <Modal label="Routine" onClose={onClose} width={760} closeOnBackdrop={false}>
      <form onSubmit={save} className="plan-form">
        <div className="modal-header">
          <h3 className="modal-title">{routine ? 'Edit routine' : 'New routine'}</h3>
        </div>
        <div className="modal-body">
          <label className="tool-field">
            Name
            <input
              className="field-input"
              value={name}
              placeholder="My routine"
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <div className="tool-field">
            On these days (optional)
            <div className="chip-row">
              {DAYS.map(([day, label]) => (
                <button
                  key={day}
                  type="button"
                  className={`chip ${days.includes(day) ? 'on' : ''}`}
                  aria-pressed={days.includes(day)}
                  onClick={() =>
                    setDays(days.includes(day) ? days.filter((d) => d !== day) : [...days, day])
                  }
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <ol className="block-list">
            {blocks.map((block, i) => (
              <BlockEditor
                key={block.id}
                block={block}
                tabs={sorted}
                onChange={(b) => setBlocks(blocks.map((old, j) => (j === i ? b : old)))}
                onMove={(by) => setBlocks(moveItem(blocks, i, by))}
                onRemove={() => setBlocks(blocks.filter((_, j) => j !== i))}
              />
            ))}
          </ol>
          <button
            type="button"
            className="btn btn-quiet btn-small"
            onClick={() => setBlocks([...blocks, { ...newBlock(), title: 'Free practice' }])}
          >
            <Plus size={14} /> Add a block
          </button>
        </div>
        <div className="modal-actions in-form">
          <span className="plan-total">{total} min</span>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={blocks.length === 0}>
            Save
          </button>
        </div>
      </form>
    </Modal>
  )
}
