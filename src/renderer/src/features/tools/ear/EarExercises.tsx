import React from 'react'
import { ChevronRight } from 'lucide-react'
import { currentLevel, EXERCISES } from '../../../../../shared/ear'
import type { IEarRecord } from '../../../../../shared/practice'
import { SelectionThumb } from '../../../components/SelectionThumb'
import { choiceLabel, CHOICES, type EarChoice } from './earChoice'

/** Where the player is in an exercise, in a few words. */
function standing(choice: EarChoice, records: IEarRecord[]): string {
  if (choice === 'mix') return 'A bit of everything'
  const record = records.find((r) => r.exercise === choice)
  const last = record?.days.at(-1)
  if (!last) return 'Not tried yet'
  const level = EXERCISES[choice].levels[currentLevel(choice, record)].label
  return `${level}, ${Math.round((last.right / last.asked) * 100)}% right`
}

/** All exercises. A list beside the chosen one, or a page of its own on phones. */
export const EarExercises: React.FC<{
  value: EarChoice
  records: IEarRecord[]
  onChange: (choice: EarChoice) => void
}> = ({ value, records, onChange }) => (
  <div className="ear-exercises has-thumb" role="group" aria-label="Exercise">
    <SelectionThumb value={value} />
    {CHOICES.map((choice) => (
      <button
        key={choice}
        type="button"
        aria-pressed={choice === value}
        data-active={choice === value}
        onClick={() => onChange(choice)}
      >
        <span>
          {choiceLabel(choice)}
          <small>{standing(choice, records)}</small>
        </span>
        <ChevronRight size={18} aria-hidden />
      </button>
    ))}
  </div>
)
