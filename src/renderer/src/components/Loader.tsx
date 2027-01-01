import React from 'react'
import { usePresence } from '../utils/usePresence'

/**
 * A line that fills from the left, slows down near the end, and completes when `active` ends.
 * It is an estimate: downloads don't report how far along they are. Sits on the bottom edge of
 * the nearest positioned ancestor.
 */
export const FillingLine: React.FC<{ active: boolean }> = ({ active }) => {
  const { mounted, closing } = usePresence(active)
  if (!mounted) return null
  return <span className="filling-line" data-done={closing || undefined} aria-hidden="true" />
}

/** The app's loading indicator. */
export const Loader: React.FC<{ label: string; detail?: string }> = ({ label, detail }) => (
  <div className="loader" role="status">
    <div className="loader-track">
      <FillingLine active />
    </div>
    <p className="loader-label">{label}</p>
    {detail && <p className="loader-detail">{detail}</p>}
  </div>
)

/** Shown while the code for a full screen is still downloading. */
export const ScreenPending: React.FC = () => (
  <div className="screen-pending">
    <Loader label="Loading" />
  </div>
)
