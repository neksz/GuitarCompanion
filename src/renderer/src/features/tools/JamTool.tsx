import React, { useEffect, useRef, useState } from 'react'
import { Play, Square, X } from 'lucide-react'
import { chordPitches, keyChords, noteName, SCALES } from '../../../../shared/music'
import { Fretboard } from '../../components/Fretboard'
import { Stepper } from '../../components/Stepper'
import {
  audioContext,
  loadGuitar,
  playPitch,
  startDrone,
  type Stop
} from '../../services/guitarSound'
import { Chips, NotePicker } from './Pickers'
import { ToolSplit } from './ToolSplit'
import { useToolTuning } from './toolTuning'

const PROGRESSIONS = {
  major: [
    { name: '1 5 6 4', steps: [0, 4, 5, 3] },
    { name: '1 6 4 5', steps: [0, 5, 3, 4] },
    { name: '2 5 1', steps: [1, 4, 0, 0] },
    { name: '12-bar blues', steps: [0, 0, 0, 0, 3, 3, 0, 0, 4, 3, 0, 4] }
  ],
  minor: [
    { name: '1 6 3 7', steps: [0, 5, 2, 6] },
    { name: '1 7 6 7', steps: [0, 6, 5, 6] },
    { name: '1 4 5', steps: [0, 3, 4, 0] },
    { name: '12-bar blues', steps: [0, 0, 0, 0, 3, 3, 0, 0, 4, 3, 0, 4] }
  ]
}

export const JamTool: React.FC = () => {
  const tuning = useToolTuning((s) => s.pitches)
  const [kind, setKind] = useState<'chords' | 'drone'>('chords')
  const [key, setKey] = useState(9)
  const [mode, setMode] = useState<'major' | 'minor'>('minor')
  const [steps, setSteps] = useState(PROGRESSIONS.minor[0].steps)
  const [bpm, setBpm] = useState(90)
  const [playing, setPlaying] = useState(false)
  const [current, setCurrent] = useState(-1)

  const minor = mode === 'minor'
  const chords = keyChords(noteName(key), minor)
  const live = useRef({ steps, chords, bpm })
  useEffect(() => {
    live.current = { steps, chords, bpm }
  })

  useEffect(() => {
    if (!playing) return
    if (kind === 'drone') return startDrone(key)

    const ctx = audioContext()
    let stops: Stop[] = []
    let nextAt = ctx.currentTime + 0.1
    let beat = 0
    let bar = 0
    const timers = new Set<ReturnType<typeof setTimeout>>()
    const schedule = (): void => {
      while (nextAt < ctx.currentTime + 0.15) {
        const { steps, chords, bpm } = live.current
        if (steps.length > 0) {
          const index = bar % steps.length
          const pitches = chordPitches(chords[steps[index]])
          const volume = (beat === 0 ? 0.34 : 0.2) * (beat === 1 || beat === 3 ? 0.8 : 1)
          const at = nextAt
          // Bass on the beat, the rest right after, like a slow strum
          const notes = beat === 0 ? pitches : pitches.slice(1)
          // Every strum damps the one before, or they would add up until the sound breaks.
          // The bass rings through the bar
          const bass = beat === 0 ? [] : stops.slice(0, 1)
          stops.slice(bass.length).forEach((stop) => stop(at))
          stops = [...bass, ...notes.map((p, i) => playPitch(p, at + i * 0.018, volume))]
          if (beat === 0) {
            timers.add(
              setTimeout(() => setCurrent(index), Math.max(0, (at - ctx.currentTime) * 1000))
            )
          }
        }
        nextAt += 60 / bpm
        beat = (beat + 1) % 4
        if (beat === 0) bar++
      }
    }
    let interval: ReturnType<typeof setInterval> | undefined
    let ended = false
    void loadGuitar().then(() => {
      if (ended) return
      nextAt = ctx.currentTime + 0.1
      interval = setInterval(schedule, 40)
      schedule()
    })
    return () => {
      ended = true
      clearInterval(interval)
      timers.forEach(clearTimeout)
      stops.forEach((stop) => stop())
      setCurrent(-1)
    }
  }, [playing, kind, key])

  const scale = SCALES.find((s) => s.name === (minor ? 'Minor pentatonic' : 'Major pentatonic'))!

  // The notes of the chord that is sounding are the safest ones to land on
  const landing =
    current < 0 ? [] : chordPitches(chords[steps[current]] ?? chords[0]).map((p) => p % 12)

  return (
    <ToolSplit
      controls={
        <>
          <Chips
            label="Kind of backing"
            value={kind}
            onChange={setKind}
            options={[
              { value: 'chords', label: 'Chord loop' },
              { value: 'drone', label: 'Drone' }
            ]}
          />
          <NotePicker label="Key" value={key} onChange={setKey} />
          <Chips
            label="Major or minor"
            value={mode}
            onChange={(m) => {
              setMode(m)
              setSteps(PROGRESSIONS[m][0].steps)
            }}
            options={[
              { value: 'major', label: 'Major' },
              { value: 'minor', label: 'Minor' }
            ]}
          />
          {kind === 'chords' && (
            <div className="tool-narrow">
              <Stepper
                label="Tempo"
                unit=" BPM"
                value={bpm}
                min={40}
                max={220}
                step={5}
                onChange={setBpm}
              />
            </div>
          )}
          <button
            type="button"
            className={`btn ${playing ? 'btn-quiet' : 'btn-primary'}`}
            disabled={kind === 'chords' && steps.length === 0 && !playing}
            onClick={() => setPlaying(!playing)}
          >
            {playing ? (
              <Square size={16} className="icon-swap" />
            ) : (
              <Play size={16} className="icon-swap" />
            )}
            {playing ? 'Stop' : 'Start'}
          </button>
        </>
      }
    >
      {kind === 'chords' && (
        <>
          <div className="jam-chords" style={{ '--bar': `${240 / bpm}s` } as React.CSSProperties}>
            {steps.map((step, i) => (
              <button
                key={i}
                type="button"
                className={`jam-chord ${i === current ? 'on' : ''}`}
                onClick={() => setSteps(steps.filter((_, s) => s !== i))}
                aria-label={`Remove ${chords[step]}`}
              >
                {chords[step]} <X size={12} aria-hidden />
              </button>
            ))}
            {steps.length === 0 && <p className="panel-hint">Add chords below.</p>}
          </div>
          <div className="tool-field">
            Add a bar of
            <div className="chip-row">
              {chords.map((chord, i) => (
                <button
                  key={chord}
                  type="button"
                  className="chip"
                  onClick={() => setSteps([...steps, i])}
                >
                  {chord}
                </button>
              ))}
            </div>
          </div>
          <div className="tool-field">
            Or start from
            <div className="chip-row">
              {PROGRESSIONS[mode].map((p) => (
                <button
                  key={p.name}
                  type="button"
                  className="chip"
                  onClick={() => setSteps(p.steps)}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
      <h2 className="tool-result">
        <span key={`${key} ${mode}`} className="swap-in">
          {noteName(key)} {scale.name.toLowerCase()}
        </span>
        <small>
          {landing.length > 0 ? 'Notes of the chord light up' : 'Always fits over this'}
        </small>
      </h2>
      <Fretboard
        tuning={tuning}
        label={`${noteName(key)} ${scale.name}`}
        marks={tuning.flatMap((open, string) =>
          Array.from({ length: 16 }, (_, fret) => fret)
            .filter((fret) => scale.intervals.includes((open + fret - key + 120) % 12))
            .map((fret) => ({
              string,
              fret,
              label: noteName(open + fret),
              lit: landing.includes((open + fret) % 12),
              tone: (open + fret) % 12 === key ? ('root' as const) : ('note' as const)
            }))
        )}
      />
    </ToolSplit>
  )
}
