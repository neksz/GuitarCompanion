import React, { useState } from 'react'
import { localDay, OTHER_PRACTICE } from '../../../../shared/planning'
import { DateField } from '../../components/DateField'
import { Modal } from '../../components/Modal'
import { SelectField } from '../../components/SelectField'
import { toOptions } from '../../components/selectOptions'
import { Stepper } from '../../components/Stepper'
import { playSessionService } from '../../services/PlaySessionService'
import { saveGoal, useGoal } from './usePlan'

const KINDS = toOptions(['Lesson', 'Improvising', 'Technique', 'Band rehearsal', 'Songwriting'])

/** Practice that no tab was open for. */
export const LogPracticeModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [what, setWhat] = useState('')
  const [minutes, setMinutes] = useState(30)
  const [today] = useState(() => localDay(new Date()))
  const [day, setDay] = useState(today)

  const save = (e: React.FormEvent): void => {
    e.preventDefault()
    const name = what.trim() || 'Other practice'
    // Noon is the same day in the charts whatever happens to the clocks. Today it ended just now
    const ended = day === today ? new Date() : new Date(`${day}T12:00:00`)
    void playSessionService.recordSession({
      fid: OTHER_PRACTICE + name.toLowerCase(),
      fn: name,
      dur: minutes * 60,
      ts: ended.toISOString()
    })
    onClose()
  }

  return (
    <Modal label="Log practice" onClose={onClose} width={520}>
      <form onSubmit={save} className="plan-form">
        <div className="modal-header">
          <h3 className="modal-title">Log practice</h3>
        </div>
        <div className="modal-body">
          <p className="panel-hint">For practice without a tab. Time in tabs counts by itself.</p>
          <label className="tool-field">
            What did you do?
            <SelectField
              creatable
              keepTyped
              placeholder="Choose, or type your own"
              value={what}
              options={KINDS}
              onChange={setWhat}
            />
          </label>
          <DateField label="Day" value={day} max={today} onChange={setDay} />
          <Stepper
            label="Minutes"
            value={minutes}
            min={5}
            max={600}
            step={5}
            onChange={setMinutes}
          />
        </div>
        <div className="modal-actions in-form">
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            Save
          </button>
        </div>
      </form>
    </Modal>
  )
}

export const GoalModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const goal = useGoal()
  const [minutes, setMinutes] = useState(goal || 120)
  const save = (value: number): void => {
    void saveGoal(value)
    onClose()
  }
  return (
    <Modal label="Weekly goal" onClose={onClose}>
      <div className="modal-header">
        <h3 className="modal-title">Weekly goal</h3>
      </div>
      <div className="modal-body">
        <Stepper
          label="Minutes per week"
          value={minutes}
          min={15}
          max={3000}
          step={15}
          onChange={setMinutes}
        />
        <p className="panel-hint">About {Math.round(minutes / 7)} minutes a day.</p>
      </div>
      <div className="modal-actions">
        {goal > 0 && (
          <button type="button" className="btn btn-quiet" onClick={() => save(0)}>
            Remove goal
          </button>
        )}
        <button type="button" className="btn btn-primary" onClick={() => save(minutes)}>
          Save
        </button>
      </div>
    </Modal>
  )
}
