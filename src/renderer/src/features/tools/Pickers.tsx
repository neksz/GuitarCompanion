import React, { useState } from 'react'
import { NOTE_NAMES, noteName, TUNINGS } from '../../../../shared/music'
import { setToolTuning, useToolTuning } from './toolTuning'
import { SelectionThumb } from '../../components/SelectionThumb'
import { SelectField } from '../../components/SelectField'
import { toOptions } from '../../components/selectOptions'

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
  <div className={`chip-row has-thumb ${square ? 'squares' : ''}`} role="group" aria-label={label}>
    <SelectionThumb value={value} />
    {options.map((o) => (
      <button
        key={o.value}
        type="button"
        className={`chip ${square ? 'square' : ''} ${o.value === value ? 'on' : ''}`}
        aria-pressed={o.value === value}
        data-active={o.value === value}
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

export const TuningPicker: React.FC = () => {
  const { text, pitches } = useToolTuning()
  const isPreset = TUNINGS.some((t) => t.name === text)
  const [custom, setCustom] = useState(!isPreset)
  const [draft, setDraft] = useState(isPreset ? pitches.map(noteName).join(' ') : text)
  const [wrong, setWrong] = useState(false)
  return (
    <div className="tuning-picker">
      <label className="tool-field">
        Tuning
        <SelectField
          value={custom ? 'custom' : text}
          options={[
            ...toOptions(TUNINGS.map((t) => t.name)),
            { value: 'custom', label: 'Another tuning…' }
          ]}
          onChange={(name) => {
            setCustom(name === 'custom')
            setWrong(false)
            if (name === 'custom') setDraft(pitches.map(noteName).join(' '))
            else setToolTuning(name)
          }}
        />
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
