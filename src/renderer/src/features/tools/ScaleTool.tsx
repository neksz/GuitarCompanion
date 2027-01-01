import React, { useEffect, useRef, useState } from 'react'
import { Volume2 } from 'lucide-react'
import { CHORD_TYPES, DEGREE_NAMES, noteName, SCALES } from '../../../../shared/music'
import { Fretboard, type FretMark } from '../../components/Fretboard'
import { Stepper } from '../../components/Stepper'
import { playPitches } from '../../services/guitarSound'
import { Chips, NotePicker, TuningPicker } from './Pickers'
import { useToolTuning } from './toolTuning'
import { SelectField } from '../../components/SelectField'

const FRETS = 17
const PATTERNS = [
  ...SCALES.map((s) => ({ id: `scale:${s.name}`, name: s.name, intervals: s.intervals })),
  ...CHORD_TYPES.map((c) => ({ id: `chord:${c.id}`, name: c.label, intervals: c.intervals }))
]

const optionsFor = (kind: string): { value: string; label: string }[] =>
  PATTERNS.filter((p) => p.id.startsWith(kind)).map((p) => ({ value: p.id, label: p.name }))
const PATTERN_OPTIONS = [
  { label: 'Scales', options: optionsFor('scale:') },
  { label: 'Arpeggios', options: optionsFor('chord:') }
]

export const ScaleTool: React.FC = () => {
  const tuning = useToolTuning((s) => s.pitches)
  const [root, setRoot] = useState(9)
  const [patternId, setPatternId] = useState(PATTERNS[0].id)
  const [labels, setLabels] = useState<'notes' | 'degrees'>('notes')
  const [position, setPosition] = useState<number | null>(null)
  const [sounding, setSounding] = useState<number | null>(null)
  const stop = useRef<() => void>(undefined)
  useEffect(() => () => stop.current?.(), [])

  const pattern = PATTERNS.find((p) => p.id === patternId) ?? PATTERNS[0]
  const marks: FretMark[] = []
  tuning.forEach((open, string) => {
    for (let fret = 0; fret <= FRETS; fret++) {
      const interval = (open + fret - root + 120) % 12
      if (!pattern.intervals.includes(interval)) continue
      const inPosition = position === null || (fret >= position && fret <= position + 4)
      marks.push({
        string,
        fret,
        label: labels === 'notes' ? noteName(open + fret) : DEGREE_NAMES[interval],
        lit: open + fret === sounding,
        tone: !inPosition ? 'dim' : interval === 0 ? 'root' : 'note'
      })
    }
  })

  const play = (): void => {
    const start = tuning[0] + ((root - tuning[0] + 120) % 12)
    const up = [...pattern.intervals, 12].map((i) => start + i)
    stop.current?.()
    const run = [...up, ...up.slice(0, -1).reverse()]
    stop.current = playPitches(run, 0.32, (i) => setSounding(i === null ? null : run[i]))
  }

  return (
    <>
      <div className="tool-fields tool-bar">
        <NotePicker value={root} onChange={setRoot} />
        <label className="tool-field">
          Scale or arpeggio
          <SelectField value={patternId} options={PATTERN_OPTIONS} onChange={setPatternId} />
        </label>
        <TuningPicker />
      </div>
      <h2 className="tool-result">
        <span key={`${root} ${patternId}`} className="swap-in">
          {noteName(root)} {pattern.name.toLowerCase()}
        </span>
        <small>{pattern.intervals.map((i) => noteName(root + i)).join('  ')}</small>
      </h2>
      <Fretboard
        tuning={tuning}
        frets={FRETS}
        marks={marks}
        label={`${noteName(root)} ${pattern.name} on the fretboard`}
      />
      <div className="tool-actions">
        <button type="button" className="btn btn-primary btn-small" onClick={play}>
          <Volume2 size={15} /> Play
        </button>
        <Chips
          label="Labels"
          value={labels}
          onChange={setLabels}
          options={[
            { value: 'notes', label: 'Notes' },
            { value: 'degrees', label: 'Degrees' }
          ]}
        />
        <Chips
          label="Part of the neck"
          value={position === null ? 'all' : 'one'}
          onChange={(v) => setPosition(v === 'all' ? null : 5)}
          options={[
            { value: 'all', label: 'Whole neck' },
            { value: 'one', label: 'One position' }
          ]}
        />
      </div>
      {position !== null && (
        <div className="tool-narrow">
          <Stepper label="From fret" value={position} min={0} max={12} onChange={setPosition} />
        </div>
      )}
    </>
  )
}
