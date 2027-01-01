import React from 'react'
import { SkipBack, SkipForward } from 'lucide-react'
import { stepQueue, useViewerStore } from '../services/viewerStore'

/** Previous and next song, while going through a setlist. */
export const QueueNav: React.FC = () => {
  const queue = useViewerStore((s) => s.queue)
  const opening = useViewerStore((s) => !!s.openingId)
  if (!queue || queue.fids.length < 2) return null
  return (
    <div className="queue-nav" title={queue.name}>
      <button
        type="button"
        className="pdf-tool-btn icon-only"
        onClick={() => stepQueue(-1)}
        disabled={opening || queue.index === 0}
        aria-label="Previous song"
      >
        <SkipBack size={16} />
      </button>
      <span className="queue-nav-count">
        {queue.index + 1} / {queue.fids.length}
      </span>
      <button
        type="button"
        className="pdf-tool-btn icon-only"
        onClick={() => stepQueue(1)}
        disabled={opening || queue.index === queue.fids.length - 1}
        aria-label="Next song"
      >
        <SkipForward size={16} />
      </button>
    </div>
  )
}
