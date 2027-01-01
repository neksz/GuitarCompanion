import React, { Fragment, useState } from 'react'
import { ClosingContext, usePresence } from '../utils/usePresence'

interface PresenceProps {
  children: React.ReactElement | null | false | undefined | '' | 0
}

/**
 * Wrap a conditionally rendered dialog or viewer in this so it can animate out.
 * The last child stays on screen, frozen, until the exit animation has finished.
 * Each opening gets a fresh instance, even if it happens during the previous exit.
 */
export const Presence: React.FC<PresenceProps> = ({ children }) => {
  const child = children || null
  const [last, setLast] = useState<React.ReactElement | null>(child)
  const [wasOpen, setWasOpen] = useState(!!child)
  const [generation, setGeneration] = useState(0)

  if (child && child !== last) setLast(child)
  if (!!child !== wasOpen) {
    setWasOpen(!!child)
    if (child) setGeneration((g) => g + 1)
  }

  const { mounted, closing } = usePresence(!!child)
  if (!mounted) return null

  return (
    <ClosingContext.Provider value={closing}>
      <Fragment key={generation}>{child ?? last}</Fragment>
    </ClosingContext.Provider>
  )
}
