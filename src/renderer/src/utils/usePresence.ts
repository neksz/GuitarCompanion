import { createContext, useContext, useEffect, useState } from 'react'

/** How long an exiting element stays mounted. Keep in step with --dur-exit in motion.css. */
export const EXIT_MS = 180

interface PresenceState {
  /** True while the element should be in the DOM, including during its exit animation. */
  mounted: boolean
  /** True only while the exit animation is playing. */
  closing: boolean
}

/** Keeps something mounted long enough to animate out after `open` turns false. */
export function usePresence(open: boolean): PresenceState {
  const [mounted, setMounted] = useState(open)
  if (open && !mounted) setMounted(true)

  useEffect(() => {
    if (open || !mounted) return
    const timer = window.setTimeout(() => setMounted(false), EXIT_MS)
    return () => window.clearTimeout(timer)
  }, [open, mounted])

  return { mounted: open || mounted, closing: !open && mounted }
}

export const ClosingContext = createContext(false)

/** Inside <Presence>, tells a component that it is on its way out. */
export const useIsClosing = (): boolean => useContext(ClosingContext)
