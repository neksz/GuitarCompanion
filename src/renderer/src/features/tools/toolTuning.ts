import { create } from 'zustand'
import { parseTuning, STANDARD_TUNING } from '../../../../shared/music'

const KEY = 'gc_tool_tuning'

interface ToolTuning {
  /** As chosen or typed. */
  text: string
  pitches: number[]
}

const read = (): ToolTuning => {
  const text = localStorage.getItem(KEY) || 'Standard'
  return { text, pitches: parseTuning(text) ?? STANDARD_TUNING }
}

/** The tuning all tools work in. */
export const useToolTuning = create<ToolTuning>(read)

/** False when the text is not a tuning. */
export function setToolTuning(text: string): boolean {
  const pitches = parseTuning(text)
  if (!pitches) return false
  localStorage.setItem(KEY, text)
  useToolTuning.setState({ text, pitches })
  return true
}
