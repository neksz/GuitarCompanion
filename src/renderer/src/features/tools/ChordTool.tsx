import React, { useMemo, useState } from 'react'
import { Volume2 } from 'lucide-react'
import {
  CHORD_TYPES,
  findChordShapes,
  nameChord,
  noteName,
  type ChordShape
} from '../../../../shared/music'
import { ChordDiagram } from '../../components/ChordDiagram'
import { Fretboard } from '../../components/Fretboard'
import { playPitch, playPitches } from '../../services/guitarSound'
import { Chips, NotePicker, TuningPicker } from './Pickers'
import { ToolSplit } from './ToolSplit'
import { useToolTuning } from './toolTuning'
import { SelectField } from '../../components/SelectField'

const pitchesOf = (shape: ChordShape, tuning: number[]): number[] =>
  shape.flatMap((fret, string) =>
    fret === null || tuning[string] === undefined ? [] : [tuning[string] + fret]
  )

const FindShapes: React.FC<{ head: React.ReactNode }> = ({ head }) => {
  const tuning = useToolTuning((s) => s.pitches)
  const [root, setRoot] = useState(0)
  const [typeId, setTypeId] = useState('maj')
  const type = CHORD_TYPES.find((t) => t.id === typeId) ?? CHORD_TYPES[0]
  const shapes = useMemo(() => findChordShapes(root, type, tuning), [root, type, tuning])
  const name = noteName(root) + type.suffix
  return (
    <ToolSplit
      controls={
        <>
          {head}
          <NotePicker value={root} onChange={setRoot} />
          <label className="tool-field">
            Chord type
            <SelectField
              value={typeId}
              options={CHORD_TYPES.map((t) => ({
                value: t.id,
                label: `${t.label} (${noteName(root) + t.suffix})`
              }))}
              onChange={setTypeId}
            />
          </label>
        </>
      }
    >
      <h2 className="tool-result">
        <span key={name} className="swap-in">
          {name}
        </span>
        <small>{type.intervals.map((i) => noteName(root + i)).join('  ')}</small>
      </h2>
      {shapes.length > 0 ? (
        <>
          <div className="chord-grid">
            {shapes.map((shape) => (
              <ChordDiagram
                key={shape.join()}
                shape={shape}
                label={`${name}: ${shape.map((f) => f ?? 'x').join(' ')}. Play`}
                onClick={() => playPitches(pitchesOf(shape, tuning))}
              />
            ))}
          </div>
          <p className="panel-hint">Tap a shape to hear it.</p>
        </>
      ) : (
        <p className="panel-hint">No comfortable shape for this chord in this tuning.</p>
      )}
    </ToolSplit>
  )
}

const NameChord: React.FC<{ head: React.ReactNode }> = ({ head }) => {
  const tuning = useToolTuning((s) => s.pitches)
  const [frets, setFrets] = useState<ChordShape>([])
  const shape = tuning.map((_, string) => frets[string] ?? null)
  const pitches = pitchesOf(shape, tuning)
  const names = nameChord(pitches)
  return (
    <ToolSplit
      controls={
        <>
          {head}
          <p className="panel-hint">Tap the frets you are holding. Tap left of the nut for open.</p>
        </>
      }
    >
      <Fretboard
        tuning={tuning}
        label="Tap the frets you are holding"
        marks={shape.flatMap((fret, string) =>
          fret === null
            ? []
            : [{ string, fret, label: noteName(tuning[string] + fret), tone: 'root' as const }]
        )}
        onTap={(string, fret) => {
          if (shape[string] !== fret) playPitch(tuning[string] + fret)
          setFrets(shape.map((f, s) => (s !== string ? f : f === fret ? null : fret)))
        }}
      />
      <h2 className="tool-result" aria-live="polite">
        <span key={names[0] ?? ''} className="swap-in">
          {names[0] ??
            (new Set(pitches.map((p) => p % 12)).size < 2
              ? 'Tap at least two notes'
              : 'No name for this')}
        </span>
        {names.length > 1 && <small>Also: {names.slice(1, 4).join(', ')}</small>}
      </h2>
      <div className="tool-actions">
        <button
          type="button"
          className="btn btn-primary btn-small"
          disabled={pitches.length === 0}
          onClick={() => playPitches(pitches)}
        >
          <Volume2 size={15} /> Play
        </button>
        <button
          type="button"
          className="btn btn-quiet btn-small"
          disabled={pitches.length === 0}
          onClick={() => setFrets([])}
        >
          Clear
        </button>
      </div>
    </ToolSplit>
  )
}

export const ChordTool: React.FC = () => {
  const [mode, setMode] = useState<'find' | 'name'>('find')
  const head = (
    <>
      <Chips
        label="What to do"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'find', label: 'Find shapes' },
          { value: 'name', label: 'Name a chord' }
        ]}
      />
      <TuningPicker />
    </>
  )
  return mode === 'find' ? <FindShapes head={head} /> : <NameChord head={head} />
}
