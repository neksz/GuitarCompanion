import React, { useState } from 'react'
import { NOTE_NAMES, noteName, TUNINGS } from '../../../../shared/music'
import { setToolTuning, useToolTuning } from './toolTuning'

export const Chips = <T extends string | number>({
  label,
  options,
  value,
  onChange,
  square
}: {
  label: string
  options: readonly { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  square?: boolean
}): React.JSX.Element => (
  <div className="chip-row" role="group" aria-label={label}>
    {options.map((o) => (
      <button
        key={o.value}
        type="button"
        className={`chip ${square ? 'square' : ''} ${o.value === value ? 'on' : ''}`}
        aria-pressed={o.value === value}
        onClick={() => onChange(o.value)}
      >
        {o.label}
      </button>
    ))}
  </div>
)

const NOTES = NOTE_NAMES.map((label, value) => ({ value, label }))

export const NotePicker: React.FC<{
  label?: string
  value: number
  onChange: (note: number) => void
}> = ({ label = 'Root note', value, onChange }) => (
  <Chips label={label} options={NOTES} value={value} onChange={onChange} square />
)

export const TuningPicker: React.FC<{ label?: string }> = ({ label = 'Tuning' }) => {
  const { text, pitches } = useToolTuning()
  const isPreset = TUNINGS.some((t) => t.name === text)
  const [custom, setCustom] = useState(!isPreset)
  const [draft, setDraft] = useState(isPreset ? pitches.map(noteName).join(' ') : text)
  const [wrong, setWrong] = useState(false)
  return (
    <div className="tuning-picker">
      <label className="tool-field">
        {label}
        <select
          className="field-input"
          value={custom ? 'custom' : text}
          onChange={(e) => {
            const name = e.target.value
            setCustom(name === 'custom')
            setWrong(false)
            if (name === 'custom') setDraft(pitches.map(noteName).join(' '))
            else setToolTuning(name)
          }}
        >
          {TUNINGS.map((t) => (
            <option key={t.name}>{t.name}</option>
          ))}
          <option value="custom">Another tuning…</option>
        </select>
      </label>
      {custom && (
        <label className="tool-field">
          Notes, low string first
          <input
            className="field-input"
            value={draft}
            placeholder="D A D G B E"
            aria-invalid={wrong}
            onChange={(e) => {
              setDraft(e.target.value)
              setWrong(!setToolTuning(e.target.value))
            }}
          />
          {wrong && <small className="tool-wrong">Write one note for each string.</small>}
        </label>
      )}
    </div>
  )
}
