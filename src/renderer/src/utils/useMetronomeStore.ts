import { create } from 'zustand'
import { createMetronomeEngine, MetronomeSound, MetronomeState } from '../services/metronomeAudio'
import { api } from '../services/api'
import {
  MAX_BEATS,
  beatLevel,
  nextBeatLevel,
  speedUpBpm,
  type BeatLevel,
  type ISpeedUp
} from '../../../shared/metronome'

const STORAGE_KEY = 'guitar_companion_metronome_config'

interface StoredMetronomeConfig {
  bpm?: number
  beatsPerMeasure?: number
  beatUnit?: number
  accentFirstBeat?: boolean
  sound?: MetronomeSound
  volume?: number
  accents?: BeatLevel[]
  subdivision?: number
  playBars?: number
  silentBars?: number
  speedUp?: ISpeedUp
}

function loadSavedConfig(): StoredMetronomeConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      return JSON.parse(raw) as StoredMetronomeConfig
    }
  } catch {
    // Ignore error
  }
  return {}
}

function saveConfig(config: StoredMetronomeConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config))
  } catch {
    // Ignore error
  }
}

export interface MetronomeStore extends MetronomeState {
  isOpen: boolean
  isPlaying: boolean
  currentBeat: number
  /** Beats since start. Unlike currentBeat it never wraps, so the pendulum can alternate. */
  beatCount: number
  tapHistory: number[]
  overrideBpm: number | null
  speedUp: ISpeedUp
  /** The bar being played has no clicks on purpose. */
  silentNow: boolean

  // Active tab context (set when a viewer is open)
  activeTabId: string | null
  activeTabName: string | null
  activeTabAttributes: Record<string, unknown> | null
  setActiveTab: (
    id: string | null,
    name: string | null,
    attributes?: Record<string, unknown> | null
  ) => void
  saveTempoToActiveTab: () => Promise<boolean>

  // Modal actions
  open: () => void
  close: () => void
  toggleOpen: () => void

  // Playback actions
  start: (customBpm?: number) => Promise<void>
  stop: () => void
  togglePlay: () => Promise<void>
  setOverrideBpm: (bpm: number | null) => void

  // Parameter actions
  setBpm: (bpm: number) => void
  adjustBpm: (delta: number) => void
  setBeatsPerMeasure: (beats: number) => void
  setBeatUnit: (unit: number) => void
  setTimeSignature: (beats: number, unit: number) => void
  /** Changes a beat from normal to accented to silent. */
  cycleBeat: (beat: number) => void
  setSubdivision: (clicks: number) => void
  setSilentBars: (playBars: number, silentBars: number) => void
  setSpeedUp: (changes: Partial<ISpeedUp>) => void
  setSound: (sound: MetronomeSound) => void
  setVolume: (volume: number) => void
  tapTempo: () => void
  playTestClick: (isAccent?: boolean) => void
}

const saved = loadSavedConfig()

export const useMetronomeStore = create<MetronomeStore>((set, get) => {
  const engine = createMetronomeEngine(() => ({
    bpm: get().overrideBpm ?? get().bpm,
    beatsPerMeasure: get().beatsPerMeasure,
    beatUnit: get().beatUnit,
    accents: get().accents,
    subdivision: get().subdivision,
    playBars: get().playBars,
    silentBars: get().silentBars,
    sound: get().sound,
    volume: get().volume
  }))

  engine.setOnBeat((beatIndex, silent) => {
    set((s) => ({ currentBeat: beatIndex, beatCount: s.beatCount + 1, silentNow: silent }))
  })

  /** The tempo the speed-up counts from. */
  let startBpm = 120
  engine.setOnBar((bar) => {
    const { speedUp, overrideBpm, bpm } = get()
    if (!speedUp.on) return
    if (bar === 0) startBpm = overrideBpm ?? bpm
    const next = speedUpBpm(startBpm, bar, speedUp)
    if (next !== (overrideBpm ?? bpm)) set({ overrideBpm: next })
  })

  const persist = (): void => {
    const s = get()
    saveConfig({
      bpm: s.bpm,
      beatsPerMeasure: s.beatsPerMeasure,
      beatUnit: s.beatUnit,
      accents: s.accents,
      subdivision: s.subdivision,
      playBars: s.playBars,
      silentBars: s.silentBars,
      speedUp: s.speedUp,
      sound: s.sound,
      volume: s.volume
    })
  }

  return {
    isOpen: false,
    isPlaying: false,
    currentBeat: -1,
    beatCount: 0,
    tapHistory: [],
    overrideBpm: null,

    activeTabId: null,
    activeTabName: null,
    activeTabAttributes: null,
    setActiveTab: (
      id: string | null,
      name: string | null,
      attributes?: Record<string, unknown> | null
    ): void => {
      set({
        activeTabId: id,
        activeTabName: name,
        activeTabAttributes: attributes ?? null
      })
    },
    saveTempoToActiveTab: async (): Promise<boolean> => {
      const { activeTabId, activeTabAttributes, bpm } = get()
      if (!activeTabId) return false
      try {
        // Only the tempo: the other details may have changed since the tab was opened
        const res = await api.updateAttributes(activeTabId, { tempo: bpm })
        if (res.success) {
          set({ activeTabAttributes: { ...activeTabAttributes, tempo: bpm } })
          window.dispatchEvent(
            new CustomEvent('guitar-companion:tempo-saved', {
              detail: { tabId: activeTabId, tempo: bpm }
            })
          )
          return true
        }
        return false
      } catch (err) {
        console.error('Failed to save tempo to tab:', err)
        return false
      }
    },

    bpm: Math.min(300, Math.max(30, saved.bpm ?? 120)),
    beatsPerMeasure: Math.min(16, Math.max(1, saved.beatsPerMeasure ?? 4)),
    beatUnit: saved.beatUnit ?? 4,
    // Older settings only had "accent on 1"
    accents: saved.accents ?? (saved.accentFirstBeat === false ? ['normal'] : []),
    subdivision: saved.subdivision ?? 1,
    playBars: saved.playBars ?? 4,
    silentBars: saved.silentBars ?? 0,
    speedUp: { step: 5, everyBars: 4, to: 160, ...saved.speedUp, on: false },
    silentNow: false,
    sound: saved.sound ?? 'woodblock',
    volume: Math.min(1, Math.max(0, saved.volume ?? 0.8)),

    open: (): void => set({ isOpen: true }),
    close: (): void => set({ isOpen: false }),
    toggleOpen: (): void => set((s) => ({ isOpen: !s.isOpen })),

    start: async (customBpm?: number): Promise<void> => {
      const override =
        customBpm !== undefined ? Math.min(300, Math.max(30, Math.round(customBpm))) : null
      set({ isPlaying: true, currentBeat: 0, beatCount: 0, overrideBpm: override })
      await engine.start()
    },

    stop: (): void => {
      engine.stop()
      set({ isPlaying: false, currentBeat: -1, overrideBpm: null, silentNow: false })
    },

    togglePlay: async (): Promise<void> => {
      const isCurrentlyPlaying = get().isPlaying
      if (isCurrentlyPlaying) {
        get().stop()
      } else {
        await get().start()
      }
    },

    setOverrideBpm: (bpm: number | null): void => {
      const clamped = bpm !== null ? Math.min(300, Math.max(30, Math.round(bpm))) : null
      set({ overrideBpm: clamped })
    },

    setBpm: (bpm: number): void => {
      const clamped = Math.min(300, Math.max(30, Math.round(bpm)))
      set({ bpm: clamped, overrideBpm: null })
      engine.restartBars()
      persist()
    },

    adjustBpm: (delta: number): void => {
      get().setBpm(get().bpm + delta)
    },

    setBeatsPerMeasure: (beats: number): void => {
      const clamped = Math.min(16, Math.max(1, Math.round(beats)))
      set({ beatsPerMeasure: clamped })
      persist()
    },

    setBeatUnit: (unit: number): void => {
      const validUnits = [2, 4, 8, 16]
      const validUnit = validUnits.includes(unit) ? unit : 4
      set({ beatUnit: validUnit })
      persist()
    },

    setTimeSignature: (beats: number, unit: number): void => {
      const clampedBeats = Math.min(16, Math.max(1, Math.round(beats)))
      const validUnits = [2, 4, 8, 16]
      const validUnit = validUnits.includes(unit) ? unit : 4
      set({ beatsPerMeasure: clampedBeats, beatUnit: validUnit })
      persist()
    },

    cycleBeat: (beat: number): void => {
      const accents = Array.from({ length: MAX_BEATS }, (_, i) => beatLevel(get().accents, i))
      accents[beat] = nextBeatLevel(accents[beat])
      set({ accents })
      persist()
    },

    setSubdivision: (clicks: number): void => {
      set({ subdivision: clicks })
      persist()
    },

    setSilentBars: (playBars: number, silentBars: number): void => {
      set({ playBars, silentBars })
      persist()
    },

    setSpeedUp: (changes: Partial<ISpeedUp>): void => {
      set((s) => ({ speedUp: { ...s.speedUp, ...changes } }))
      engine.restartBars()
      persist()
    },

    setSound: (sound: MetronomeSound): void => {
      set({ sound })
      persist()
    },

    setVolume: (volume: number): void => {
      const clamped = Math.min(1, Math.max(0, volume))
      set({ volume: clamped })
      persist()
    },

    tapTempo: (): void => {
      const now = performance.now()
      const prevTaps = get().tapHistory
      // If gap since last tap is > 2.5s, reset tap history
      const recentTaps =
        prevTaps.length > 0 && now - prevTaps[prevTaps.length - 1] > 2500 ? [] : prevTaps

      const newTaps = [...recentTaps, now].slice(-5)
      set({ tapHistory: newTaps })

      if (newTaps.length >= 2) {
        let totalDiff = 0
        for (let i = 1; i < newTaps.length; i++) {
          totalDiff += newTaps[i] - newTaps[i - 1]
        }
        const avgInterval = totalDiff / (newTaps.length - 1)
        if (avgInterval > 0) {
          const calculatedBpm = Math.round(60000 / avgInterval)
          get().setBpm(calculatedBpm)
        }
      }
    },

    playTestClick: (isAccent = false): void => {
      engine.playSingleClick(isAccent)
    }
  }
})
