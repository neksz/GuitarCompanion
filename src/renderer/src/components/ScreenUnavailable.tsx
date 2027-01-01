import React from 'react'

/** Stands in for a screen whose code could not be downloaded (offline, or replaced by an update). */
export const ScreenUnavailable: React.FC<{ onClose?: () => void }> = ({ onClose }) => (
  <div className="screen-pending" role="alert">
    <p>This screen could not be loaded. Check your connection, then reload.</p>
    <div>
      {onClose && (
        <button type="button" className="btn btn-quiet" onClick={() => onClose()}>
          Back
        </button>
      )}
      <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
        Reload
      </button>
    </div>
  </div>
)
