import React from 'react'

type SliderProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange'> & {
  value: number
  min: number
  max: number
  onChange: (value: number) => void
}

/** A range input whose track is filled up to the handle. */
export const Slider: React.FC<SliderProps> = ({ value, onChange, className = '', ...props }) => {
  const filled = ((value - props.min) / (props.max - props.min || 1)) * 100
  return (
    <input
      {...props}
      type="range"
      className={`slider ${className}`}
      style={{ '--filled': `${Math.max(0, Math.min(100, filled))}%` } as React.CSSProperties}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  )
}
