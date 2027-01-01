import React from 'react'
import { Play, Square } from 'lucide-react'
import { Slider } from '../components/Slider'
import { Stepper } from '../components/Stepper'
import type { ISpeedTrainer } from '../../../shared/speedTrainer'

export type CountIn = 'off' | 'start' | 'repeat'

export interface TrackMix {
  index: number
  name: string
  mute: boolean
  solo: boolean
  volume: number
}

interface GpPracticePageProps {
  trainer: ISpeedTrainer
  onTrainerChange: (trainer: ISpeedTrainer) => void
  trainerRunning: boolean
  trainerRepeats: number
  onTrainerToggle: () => void
  songBpm: number
  loopLabel: string | null
  countIn: CountIn
  onCountInChange: (value: CountIn) => void
  mix: TrackMix[]
  onMixChange: (track: TrackMix) => void
  pitch: number
  onPitchChange: (semitones: number) => void
  tuning: string
  fretboard: boolean
  onFretboardChange: (on: boolean) => void
}

const COUNT_IN: { id: CountIn; label: string }[] = [
  { id: 'off', label: 'Off' },
  { id: 'start', label: 'Before playing' },
  { id: 'repeat', label: 'Each repeat too' }
]

/** The player's less used controls, out of the way of the player bar. */
export const GpPracticePage: React.FC<GpPracticePageProps> = (p) => {
  const set = (changes: Partial<ISpeedTrainer>): void =>
    p.onTrainerChange({ ...p.trainer, ...changes })
  const bpm = (percent: number): number => Math.round((p.songBpm * percent) / 100)
  return (
    <>
      <h4>Speed trainer</h4>
      <p className="panel-hint">
        Repeats {p.loopLabel ? p.loopLabel.toLowerCase() : 'the whole song'} and gets faster, from{' '}
        {bpm(p.trainer.from)} to {bpm(p.trainer.to)} BPM.
      </p>
      <Stepper
        label="Start at"
        unit="%"
        value={p.trainer.from}
        min={25}
        max={p.trainer.to}
        step={5}
        disabled={p.trainerRunning}
        onChange={(from) => set({ from })}
      />
      <Stepper
        label="Faster by"
        unit="%"
        value={p.trainer.step}
        min={1}
        max={20}
        disabled={p.trainerRunning}
        onChange={(step) => set({ step })}
      />
      <Stepper
        label="After repeats"
        value={p.trainer.every}
        min={1}
        max={20}
        disabled={p.trainerRunning}
        onChange={(every) => set({ every })}
      />
      <Stepper
        label="Stop at"
        unit="%"
        value={p.trainer.to}
        min={p.trainer.from}
        max={150}
        step={5}
        disabled={p.trainerRunning}
        onChange={(to) => set({ to })}
      />
      <button
        type="button"
        className={`btn btn-small ${p.trainerRunning ? 'btn-quiet' : 'btn-primary'}`}
        onClick={p.onTrainerToggle}
      >
        {p.trainerRunning ? <Square size={14} /> : <Play size={14} />}
        {p.trainerRunning ? `Stop trainer (repeat ${p.trainerRepeats + 1})` : 'Start trainer'}
      </button>

      <h4>Count-in</h4>
      <div className="chip-row" role="group" aria-label="Count-in">
        {COUNT_IN.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`chip ${p.countIn === c.id ? 'on' : ''}`}
            aria-pressed={p.countIn === c.id}
            onClick={() => p.onCountInChange(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>

      <h4>Instruments</h4>
      {p.mix.map((track) => (
        <div key={track.index} className="mix-row">
          <span className="mix-name" title={track.name}>
            {track.name}
          </span>
          <button
            type="button"
            className={`chip square ${track.mute ? 'on' : ''}`}
            aria-pressed={track.mute}
            aria-label={`Mute ${track.name}`}
            title="Mute"
            onClick={() => p.onMixChange({ ...track, mute: !track.mute })}
          >
            M
          </button>
          <button
            type="button"
            className={`chip square ${track.solo ? 'on' : ''}`}
            aria-pressed={track.solo}
            aria-label={`Solo ${track.name}`}
            title="Solo"
            onClick={() => p.onMixChange({ ...track, solo: !track.solo })}
          >
            S
          </button>
          <Slider
            min={0}
            max={1.5}
            step={0.05}
            value={track.volume}
            aria-label={`Volume of ${track.name}`}
            onChange={(volume) => p.onMixChange({ ...track, volume })}
          />
        </div>
      ))}

      <h4>Pitch</h4>
      <Stepper label="Semitones" value={p.pitch} min={-12} max={12} onChange={p.onPitchChange} />
      <p className="panel-hint">
        Play along without retuning. This tab is in {p.tuning || 'standard tuning'}. If your guitar
        is tuned one semitone higher, choose +1. Only the sound changes, not the tab.
      </p>

      <h4>Fretboard</h4>
      <label className="check-row">
        <input
          type="checkbox"
          checked={p.fretboard}
          onChange={(e) => p.onFretboardChange(e.target.checked)}
        />
        Show the notes on a fretboard as they play
      </label>
    </>
  )
}
