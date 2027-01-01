import React from 'react'
import { Minus, Plus } from 'lucide-react'

/** A number with a button on each side. */
export const Stepper: React.FC<{
  label: string
  value: number
  unit?: string
  min: number
  max: number
  step?: number
  disabled?: boolean
  onChange: (value: number) => void
}> = ({ label, value, unit = '', min, max, step = 1, disabled, onChange }) => (
  <div className="stepper-row">
    <span>{label}</span>
    <div className="stepper">
      <button
        type="button"
        aria-label={`${label}, less`}
        disabled={disabled || value <= min}
        onClick={() => onChange(Math.max(min, value - step))}
      >
        <Minus size={14} />
      </button>
      <output>
        {value > 0 && min < 0 ? '+' : ''}
        {value}
        {unit}
      </output>
      <button
        type="button"
        aria-label={`${label}, more`}
        disabled={disabled || value >= max}
        onClick={() => onChange(Math.min(max, value + step))}
      >
        <Plus size={14} />
      </button>
    </div>
  </div>
)
