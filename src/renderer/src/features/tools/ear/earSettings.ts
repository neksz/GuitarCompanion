import { create } from 'zustand'
import type { Direction } from '../../../../../shared/ear'
import type { Voice } from '../../../services/guitarSound'

const KEY = 'gc_ear_training'

interface EarSettings {
  answerWith: 'buttons' | 'neck' | 'mic'
  keyFrom: 'chords' | 'drone'
  direction: Direction | 'any'
  sound: Voice | 'any'
}

const DEFAULTS: EarSettings = {
  answerWith: 'buttons',
  keyFrom: 'chords',
  direction: 'any',
  sound: 'clean'
}

const read = (): EarSettings => {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }
  } catch {
    return DEFAULTS
  }
}

export const useEarSettings = create<EarSettings>(read)

export function setEarSettings(changes: Partial<EarSettings>): void {
  useEarSettings.setState(changes)
  localStorage.setItem(KEY, JSON.stringify(useEarSettings.getState()))
}

const VOICES: Voice[] = ['clean', 'overdrive', 'keys']
export const pickVoice = (sound: EarSettings['sound']): Voice =>
  sound === 'any' ? VOICES[Math.floor(Math.random() * VOICES.length)] : sound
