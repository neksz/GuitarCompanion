import React, { useState } from 'react'
import { capoOptions, EASY_KEYS, keyChords, NOTE_NAMES, noteName } from '../../../../shared/music'
import { Stepper } from '../../components/Stepper'
import { Chips, NotePicker } from './Pickers'

const MODES = [
  { value: 'major' as const, label: 'Major' },
  { value: 'minor' as const, label: 'Minor' }
]

export const CapoTool: React.FC = () => {
  const [key, setKey] = useState(3)
  const [mode, setMode] = useState<'major' | 'minor'>('major')
  const [shapes, setShapes] = useState<string>('G')
  const [capo, setCapo] = useState(2)
  const minor = mode === 'minor'
  const options = capoOptions(noteName(key), minor)
  const sounding = keyChords(noteName(key), minor)
  const suffix = minor ? 'm' : ''
  const easy = EASY_KEYS[mode]
  const shapesKey = (easy as readonly string[]).includes(shapes) ? shapes : easy[0]

  return (
    <div className="tool-columns">
      <section className="tool-stage">
        <h2>Match a recording</h2>
        <p className="panel-hint">Which key is the recording in?</p>
        <NotePicker label="Key" value={key} onChange={setKey} />
        <Chips label="Major or minor" options={MODES} value={mode} onChange={setMode} />
        <div className="capo-table">
          <table>
            <thead>
              <tr>
                <th>To sound like</th>
                {sounding.map((chord) => (
                  <th key={chord}>{chord}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {options.map((o) => (
                <tr key={o.shapes}>
                  <th>
                    {o.capo === 0 ? 'No capo' : `Capo ${o.capo}`}
                    <small>
                      {o.shapes}
                      {suffix} shapes
                    </small>
                  </th>
                  {keyChords(o.shapes, minor).map((chord) => (
                    <td key={chord}>{chord}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="tool-controls">
        <h2>What am I playing?</h2>
        <p className="panel-hint">The shapes you hold, and where the capo is.</p>
        <Chips
          label="Shapes"
          options={easy.map((k) => ({ value: k as string, label: k + suffix }))}
          value={shapesKey}
          onChange={setShapes}
        />
        <div className="tool-narrow">
          <Stepper label="Capo on fret" value={capo} min={0} max={11} onChange={setCapo} />
        </div>
        <p className="tool-result" aria-live="polite">
          <span key={`${shapesKey} ${capo} ${mode}`} className="swap-in">
            Sounds in {noteName(NOTE_NAMES.indexOf(shapesKey as 'C') + capo)}
            {suffix}
          </span>
        </p>
      </section>
    </div>
  )
}
