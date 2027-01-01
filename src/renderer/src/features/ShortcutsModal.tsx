import React from 'react'
import { Modal } from '../components/Modal'
import { useViewerStore } from '../services/viewerStore'

type Shortcut = [keys: string, what: string]

const EVERYWHERE: Shortcut[] = [
  ['M', 'Metronome'],
  ['?', 'This list']
]

const IN_TABS = {
  gp: [
    ['Space', 'Play or pause'],
    ['← →', 'One bar back or forward'],
    ['↑ ↓, Page Up, Page Down', 'Scroll, also with a page-turn pedal'],
    ['L', 'Loop'],
    ['[ ]', 'Slower, faster'],
    ['M', 'Click along with the tab'],
    ['N', 'Notation or tab'],
    ['B', 'Fretboard'],
    ['P', 'Practice panel'],
    ['+ − 0', 'Zoom'],
    ['F', 'Fullscreen'],
    ['I', 'Light or dark page'],
    ['Esc', 'Close']
  ],
  pdf: [
    ['← →, Space, Page Up, Page Down', 'Turn pages, also with a pedal'],
    ['Home, End', 'First or last page'],
    ['S', 'Auto-scroll'],
    ['P', 'Practice panel'],
    ['E', 'Draw on the page'],
    ['+ − 0', 'Zoom'],
    ['R', 'Rotate'],
    ['F', 'Fullscreen'],
    ['I', 'Light or dark page'],
    ['Esc', 'Close']
  ],
  txt: [
    ['Space, Page Up, Page Down', 'Scroll, also with a pedal'],
    ['Home, End', 'Top or bottom'],
    ['S', 'Auto-scroll'],
    ['P', 'Practice panel'],
    ['+ −', 'Text size'],
    ['F', 'Fullscreen'],
    ['I', 'Light or dark page'],
    ['Esc', 'Close']
  ]
} satisfies Record<string, Shortcut[]>

const TITLES = { gp: 'Guitar Pro tabs', pdf: 'PDFs', txt: 'Text tabs' }

const List: React.FC<{ items: Shortcut[] }> = ({ items }) => (
  <dl className="shortcut-list">
    {items.map(([keys, what]) => (
      <div key={keys + what}>
        <dt>{keys}</dt>
        <dd>{what}</dd>
      </div>
    ))}
  </dl>
)

/** Only what works right now, or everything from the library. */
export const ShortcutsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const kind = useViewerStore((s) => s.active?.kind)
  return (
    <Modal label="Keyboard shortcuts" onClose={onClose} width={kind ? 480 : 980}>
      <div className="modal-header">
        <h3 className="modal-title">Keyboard shortcuts</h3>
      </div>
      <div className={`modal-body ${kind ? '' : 'shortcut-columns'}`}>
        {(kind ? [kind] : (['gp', 'pdf', 'txt'] as const)).map((k) => (
          <section key={k}>
            <h4 className="shortcut-title">{TITLES[k]}</h4>
            <List items={IN_TABS[k]} />
          </section>
        ))}
        <section>
          <h4 className="shortcut-title">Everywhere</h4>
          <List items={kind === 'gp' ? EVERYWHERE.slice(1) : EVERYWHERE} />
        </section>
      </div>
      <div className="modal-actions">
        <button type="button" className="btn btn-quiet" onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  )
}
