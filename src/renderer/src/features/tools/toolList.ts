import {
  AudioLines,
  Ear,
  Grid3x3,
  Guitar,
  ListMusic,
  Mic,
  Music4,
  Target,
  type LucideIcon
} from 'lucide-react'
import { MetronomeIcon } from '../../components/MetronomeIcon'
import { useNavigation, type ToolId } from '../../services/navigation'
import { useMetronomeStore } from '../../utils/useMetronomeStore'

export interface ITool {
  id: ToolId
  label: string
  text: string
  icon: LucideIcon | typeof MetronomeIcon
}

export const TOOLS: ITool[] = [
  {
    id: 'metronome',
    label: 'Metronome',
    text: 'Accents, subdivisions, gradual speed-up and silent bars',
    icon: MetronomeIcon
  },
  {
    id: 'chords',
    label: 'Chords',
    text: 'Find shapes by name, or name what you are fretting',
    icon: Grid3x3
  },
  {
    id: 'scales',
    label: 'Scales and arpeggios',
    text: 'See them on the whole neck, in any tuning',
    icon: Guitar
  },
  {
    id: 'capo',
    label: 'Capo and keys',
    text: 'Find easy shapes for the key of a recording',
    icon: Music4
  },
  {
    id: 'jam',
    label: 'Jam loop',
    text: 'A drone or chord loop to improvise over',
    icon: ListMusic
  },
  {
    id: 'ear',
    label: 'Ear training',
    text: 'Hear notes, melodies and chords in a key, and sing them',
    icon: Ear
  },
  {
    id: 'notes',
    label: 'Fretboard notes',
    text: 'Learn where every note is',
    icon: Target
  },
  {
    id: 'audio',
    label: 'Slow down audio',
    text: 'Play your own audio files slower, at the same pitch, with loops',
    icon: AudioLines
  },
  {
    id: 'recorder',
    label: 'Recorder',
    text: 'Record yourself and listen back',
    icon: Mic
  }
]

export const toolLabel = (id: string): string => TOOLS.find((t) => t.id === id)?.label ?? 'Tool'

export function openTool(id: ToolId): void {
  // The metronome has to be reachable everywhere, so it is a window and not a page
  if (id === 'metronome') useMetronomeStore.getState().open()
  else useNavigation.setState({ screen: 'tools', tool: id })
}
