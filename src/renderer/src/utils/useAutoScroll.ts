import { RefObject, useEffect, useState } from 'react'
import { setPracticeBusy } from '../services/practiceTimer'
import { updateSong } from '../services/practiceStore'

export const MIN_SCROLL_SPEED = 4
export const MAX_SCROLL_SPEED = 120
const DEFAULT_SCROLL_SPEED = 20

export interface AutoScroll {
  running: boolean
  /** Pixels per second. */
  speed: number
  toggle: () => void
  stop: () => void
  changeSpeed: (delta: number) => void
}

/** Scrolls an element slowly and evenly. The speed is remembered for the song. */
export function useAutoScroll(
  ref: RefObject<HTMLElement | null>,
  fid: string,
  savedSpeed: number | undefined
): AutoScroll {
  const [running, setRunning] = useState(false)
  const [changed, setChanged] = useState<number | null>(null)
  const speed = changed ?? savedSpeed ?? DEFAULT_SCROLL_SPEED

  useEffect(() => {
    setPracticeBusy('scroll', running)
    if (!running) return
    let frame = 0
    let last = performance.now()
    // scrollTop is rounded, so the exact position is kept here
    let position = ref.current?.scrollTop ?? 0
    const step = (now: number): void => {
      const element = ref.current
      if (element) {
        // Follow along when the user scrolls by hand
        if (Math.abs(element.scrollTop - position) > 2) position = element.scrollTop
        position += (speed * Math.min(100, now - last)) / 1000
        element.scrollTop = position
        if (element.scrollTop + element.clientHeight >= element.scrollHeight - 1) {
          setRunning(false)
          return
        }
      }
      last = now
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(frame)
      setPracticeBusy('scroll', false)
    }
  }, [running, speed, ref])

  useEffect(() => {
    if (changed === null) return
    const timer = setTimeout(() => updateSong(fid, { scrollSpeed: changed }), 800)
    return () => clearTimeout(timer)
  }, [changed, fid])

  return {
    running,
    speed,
    toggle: () => setRunning((on) => !on),
    stop: () => setRunning(false),
    changeSpeed: (delta) =>
      setChanged(Math.min(MAX_SCROLL_SPEED, Math.max(MIN_SCROLL_SPEED, speed + delta)))
  }
}
