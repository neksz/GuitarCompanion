import React, { useState } from 'react'
import { SlidersHorizontal, X } from 'lucide-react'
import { Modal } from '../../../components/Modal'
import { Presence } from '../../../components/Presence'
import { Chips, TuningPicker } from '../Pickers'
import { useToolTuning } from '../toolTuning'
import { setEarSettings, useEarSettings } from './earSettings'

const ANSWER_WITH = [
  { value: 'buttons' as const, label: 'Buttons' },
  { value: 'neck' as const, label: 'Neck on screen' },
  { value: 'mic' as const, label: 'My guitar or voice' }
]
const KEY_FROM = [
  { value: 'chords' as const, label: 'Four chords' },
  { value: 'drone' as const, label: 'A drone' }
]
const DIRECTIONS = [
  { value: 'any' as const, label: 'Any way' },
  { value: 'up' as const, label: 'Up' },
  { value: 'down' as const, label: 'Down' },
  { value: 'together' as const, label: 'Both together' }
]
const SOUNDS = [
  { value: 'clean' as const, label: 'Clean guitar' },
  { value: 'overdrive' as const, label: 'Overdriven guitar' },
  { value: 'keys' as const, label: 'Keys' },
  { value: 'any' as const, label: 'A mix of them' }
]

const labelOf = (options: { value: string; label: string }[], value: string): string =>
  options.find((o) => o.value === value)?.label ?? ''

/** What is set now in one line. Rarely changed, so the choices open on demand. */
export const EarSetup: React.FC<{ answers: boolean; inKey: boolean; intervals: boolean }> = ({
  answers,
  inKey,
  intervals
}) => {
  const [open, setOpen] = useState(false)
  const settings = useEarSettings()
  const tuning = useToolTuning((s) => s.text)
  const onNeck = answers && settings.answerWith === 'neck'
  const close = (): void => setOpen(false)
  const parts = [
    answers && labelOf(ANSWER_WITH, settings.answerWith),
    onNeck && tuning !== 'Standard' && tuning,
    inKey && labelOf(KEY_FROM, settings.keyFrom),
    intervals && labelOf(DIRECTIONS, settings.direction),
    labelOf(SOUNDS, settings.sound)
  ].filter((part) => !!part) as string[]
  const summary = parts
    .map((part, i) => (i === 0 || part === tuning ? part : part[0].toLowerCase() + part.slice(1)))
    .join(', ')

  return (
    <>
      <button
        type="button"
        className="ear-setup"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <SlidersHorizontal size={18} aria-hidden />
        <span>
          Practice settings
          <small>{summary}</small>
        </span>
      </button>
      <Presence>
        {open && (
          <Modal label="Practice settings" onClose={close} width={480}>
            <div className="modal-header">
              <h3 className="modal-title">Practice settings</h3>
              <button type="button" className="icon-btn ghost" onClick={close} aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <div className="modal-body ear-settings">
              {answers && (
                <div className="tool-field">
                  Answer with
                  <Chips
                    label="Answer with"
                    options={ANSWER_WITH}
                    value={settings.answerWith}
                    onChange={(answerWith) => setEarSettings({ answerWith })}
                  />
                  {settings.answerWith === 'mic' && (
                    <p className="panel-hint">
                      Play one note at a time, in any octave. For chords, play the root.
                    </p>
                  )}
                </div>
              )}
              {onNeck && <TuningPicker />}
              {inKey && (
                <div className="tool-field">
                  Set the key with
                  <Chips
                    label="Set the key with"
                    options={KEY_FROM}
                    value={settings.keyFrom}
                    onChange={(keyFrom) => setEarSettings({ keyFrom })}
                  />
                </div>
              )}
              {intervals && (
                <div className="tool-field">
                  Intervals go
                  <Chips
                    label="Intervals go"
                    options={DIRECTIONS}
                    value={settings.direction}
                    onChange={(direction) => setEarSettings({ direction })}
                  />
                </div>
              )}
              <div className="tool-field">
                Sound
                <Chips
                  label="Sound"
                  options={SOUNDS}
                  value={settings.sound}
                  onChange={(sound) => setEarSettings({ sound })}
                />
              </div>
              <button type="button" className="btn btn-primary" onClick={close}>
                Done
              </button>
            </div>
          </Modal>
        )}
      </Presence>
    </>
  )
}
