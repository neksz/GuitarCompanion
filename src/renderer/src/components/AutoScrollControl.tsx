import React from 'react'
import { ChevronsDown, Minus, Pause, Plus } from 'lucide-react'
import type { AutoScroll } from '../utils/useAutoScroll'

export const AutoScrollControl: React.FC<{ scroll: AutoScroll }> = ({ scroll }) => (
  <div className="pdf-tool-group" role="group" aria-label="Auto-scroll">
    <button
      type="button"
      className={`pdf-tool-btn icon-only ${scroll.running ? 'active' : ''}`}
      onClick={scroll.toggle}
      title={scroll.running ? 'Stop auto-scroll (S)' : 'Auto-scroll (S)'}
      aria-label={scroll.running ? 'Stop auto-scroll' : 'Start auto-scroll'}
    >
      {scroll.running ? <Pause size={16} /> : <ChevronsDown size={16} />}
    </button>
    <button
      type="button"
      className="pdf-tool-btn icon-only"
      onClick={() => scroll.changeSpeed(-4)}
      aria-label="Scroll slower"
    >
      <Minus size={14} />
    </button>
    <span className="scroll-speed" title="Auto-scroll speed">
      {Math.round(scroll.speed / 4)}
    </span>
    <button
      type="button"
      className="pdf-tool-btn icon-only"
      onClick={() => scroll.changeSpeed(4)}
      aria-label="Scroll faster"
    >
      <Plus size={14} />
    </button>
  </div>
)
