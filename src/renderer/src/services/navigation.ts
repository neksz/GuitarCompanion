import { create } from 'zustand'

export type ToolId =
  | 'metronome'
  | 'chords'
  | 'scales'
  | 'capo'
  | 'jam'
  | 'ear'
  | 'notes'
  | 'audio'
  | 'recorder'

interface Navigation {
  screen: string
  /** The tool shown on the Tools screen. Null shows the list. */
  tool: Exclude<ToolId, 'metronome'> | null
  /** A page within the tool, for tools that are too much for one page on phones. */
  inner: { title: string; back: () => void } | null
}

/** Which screen is shown. A store, so that routines and lists can take the user somewhere. */
export const useNavigation = create<Navigation>(() => ({ screen: 'all', tool: null, inner: null }))

export const goTo = (screen: string): void => useNavigation.setState({ screen, tool: null })
