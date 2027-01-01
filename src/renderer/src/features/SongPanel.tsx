import React, { useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Check,
  ChevronDown,
  ExternalLink,
  MapPin,
  NotebookPen,
  Play,
  Plus,
  Trash2,
  X
} from 'lucide-react'
import {
  bestSpeed,
  type ISectionRecord,
  type ISpeedEntry,
  type SectionProgress
} from '../../../shared/practice'
import { newId, removeRecord, saveRecord, updateSong } from '../services/practiceStore'
import { useRecords, useSong } from '../services/practiceStore'
import { Takes } from './Takes'
import { usePresence } from '../utils/usePresence'
import { useSheetDrag } from '../utils/useSheetDrag'

const PROGRESS: { id: SectionProgress; label: string }[] = [
  { id: 'new', label: 'Not started' },
  { id: 'slow', label: 'Slow' },
  { id: 'speed', label: 'At speed' },
  { id: 'memorized', label: 'Memorized' }
]

export interface PanelPage {
  id: string
  label: string
  content: React.ReactNode
}

interface SongPanelProps {
  fid: string
  open: boolean
  onClose: () => void
  /** The place a new section would mark. Null when there is nothing to mark yet. */
  newSection: Partial<ISectionRecord> | null
  newSectionLabel: string
  /** The exact spot at the moment the section is saved, where it changes all the time. */
  readPlace?: () => Partial<ISectionRecord>
  /** Shown while there is nothing to mark. */
  newSectionHint?: string
  onGoTo: (section: ISectionRecord) => void
  /** Sections the file itself names. */
  fileSections?: { key: string; name: string; detail: string; onGo: () => void }[]
  /** The speed being played right now. */
  bpm: number | null
  pages?: PanelPage[]
  /** Fullscreen shows only what is inside the viewer, so the panel has to be there too. */
  container: HTMLElement | null
}

/** Saves a text field when it is left, not on every key. */
const SavedText: React.FC<{
  value: string
  onSave: (value: string) => void
  label: string
  placeholder?: string
  rows?: number
}> = ({ value, onSave, label, placeholder, rows }) => {
  const [draft, setDraft] = useState<string | null>(null)
  const props = {
    className: 'field-input',
    value: draft ?? value,
    placeholder,
    'aria-label': label,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setDraft(e.target.value),
    onBlur: () => {
      if (draft !== null && draft !== value) onSave(draft)
      setDraft(null)
    }
  }
  return rows ? <textarea rows={rows} {...props} /> : <input type="text" {...props} />
}

const SpeedLog: React.FC<{
  speeds: ISpeedEntry[]
  bpm: number | null
  onChange: (speeds: ISpeedEntry[]) => void
}> = ({ speeds, bpm, onChange }) => {
  const recent = speeds.slice(-12)
  const top = Math.max(1, ...recent.map((s) => s.bpm))
  const best = bestSpeed(speeds)
  return (
    <div className="speed-log">
      <div className="speed-log-row">
        <span>{best > 0 ? `Best clean speed: ${best} BPM` : 'No clean speed saved yet'}</span>
        {bpm !== null && (
          <button
            type="button"
            className="btn btn-quiet btn-small"
            onClick={() => onChange([...speeds, { ts: new Date().toISOString(), bpm }])}
          >
            <Check size={14} /> Clean at {bpm}
          </button>
        )}
      </div>
      {recent.length > 1 && (
        <div className="speed-bars" role="img" aria-label="Clean speeds, oldest first">
          {recent.map((s) => (
            <span
              key={s.ts}
              style={{ height: `${Math.max(12, (s.bpm / top) * 100)}%` }}
              title={`${s.bpm} BPM, ${new Date(s.ts).toLocaleDateString()}`}
            />
          ))}
        </div>
      )}
      {speeds.length > 0 && (
        <button type="button" className="link-btn" onClick={() => onChange(speeds.slice(0, -1))}>
          Remove the last one ({speeds[speeds.length - 1].bpm} BPM)
        </button>
      )}
    </div>
  )
}

const SectionItem: React.FC<{
  section: ISectionRecord
  bpm: number | null
  onGoTo: () => void
}> = ({ section, bpm, onGoTo }) => {
  const [open, setOpen] = useState(false)
  const change = (changes: Partial<ISectionRecord>): Promise<void> =>
    saveRecord({ ...section, ...changes })
  const progress = PROGRESS.find((p) => p.id === section.progress) ?? PROGRESS[0]
  return (
    <li className="section-item">
      <div className="section-row">
        <button type="button" className="section-go" onClick={onGoTo}>
          {section.startTick !== undefined ? <Play size={14} /> : <MapPin size={14} />}
          <span className="section-name">{section.name}</span>
          <span className="section-detail">
            {section.bars ?? (section.page ? `Page ${section.page}` : '')}
          </span>
        </button>
        <span className={`progress-pill progress-${progress.id}`}>{progress.label}</span>
        <button
          type="button"
          className="icon-btn ghost"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={`Details of ${section.name}`}
        >
          <ChevronDown size={16} className={open ? 'flipped' : ''} />
        </button>
      </div>
      {open && (
        <div className="section-details">
          <SavedText
            label="Section name"
            value={section.name}
            onSave={(name) => name.trim() && change({ name: name.trim() })}
          />
          <div className="chip-row" role="group" aria-label="Progress">
            {PROGRESS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`chip ${p.id === progress.id ? 'on' : ''}`}
                aria-pressed={p.id === progress.id}
                onClick={() => change({ progress: p.id })}
              >
                {p.label}
              </button>
            ))}
          </div>
          <SpeedLog
            speeds={section.speeds ?? []}
            bpm={bpm}
            onChange={(speeds) => change({ speeds })}
          />
          <SavedText
            label="Section note"
            placeholder="Note, for example: watch the slide into bar 12"
            value={section.note ?? ''}
            rows={2}
            onSave={(note) => change({ note })}
          />
          <button type="button" className="link-btn danger" onClick={() => removeRecord(section)}>
            <Trash2 size={13} /> Delete section
          </button>
        </div>
      )}
    </li>
  )
}

const NotesPage: React.FC<{ fid: string; bpm: number | null }> = ({ fid, bpm }) => {
  const song = useSong(fid)
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const links = song?.links ?? []

  const addLink = (e: React.FormEvent): void => {
    e.preventDefault()
    const full = /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`
    if (!url.trim() || !URL.canParse(full)) return
    const name = title.trim() || new URL(full).hostname
    updateSong(fid, { links: [...links, { title: name, url: full }] })
    setTitle('')
    setUrl('')
  }

  return (
    <>
      <h4>Notes</h4>
      <SavedText
        label="Song notes"
        placeholder="Strumming pattern, tone settings, things to remember…"
        value={song?.note ?? ''}
        rows={6}
        onSave={(note) => updateSong(fid, { note })}
      />
      <h4>Whole song</h4>
      <SpeedLog
        speeds={song?.speeds ?? []}
        bpm={bpm}
        onChange={(speeds) => updateSong(fid, { speeds })}
      />
      <h4>Links</h4>
      {links.map((link, index) => (
        <div key={`${link.url}-${index}`} className="link-row">
          <a href={link.url} target="_blank" rel="noopener noreferrer">
            <ExternalLink size={14} /> {link.title}
          </a>
          <button
            type="button"
            className="icon-btn ghost"
            aria-label={`Remove link ${link.title}`}
            onClick={() => updateSong(fid, { links: links.filter((_, i) => i !== index) })}
          >
            <X size={14} />
          </button>
        </div>
      ))}
      <form onSubmit={addLink} className="link-form">
        <input
          className="field-input"
          placeholder="Lesson or recording address"
          aria-label="Link address"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <input
          className="field-input"
          placeholder="Name (optional)"
          aria-label="Link name"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <button type="submit" className="btn btn-quiet btn-small" disabled={!url.trim()}>
          <Plus size={14} /> Add link
        </button>
      </form>
    </>
  )
}

export const SongPanelButton: React.FC<{ open: boolean; onClick: () => void }> = ({
  open,
  onClick
}) => (
  <button
    type="button"
    className={`pdf-tool-btn icon-only single-btn panel-btn ${open ? 'active' : ''}`}
    onClick={onClick}
    aria-expanded={open}
    title="Practice panel (P)"
    aria-label="Practice panel"
  >
    <NotebookPen size={17} />
  </button>
)

const byPosition = (a: ISectionRecord, b: ISectionRecord): number =>
  (a.startTick ?? 0) - (b.startTick ?? 0) ||
  (a.page ?? 0) - (b.page ?? 0) ||
  (a.y ?? 0) - (b.y ?? 0)

/** Sections, notes and practice tools for the open song. A side panel, or a sheet on phones. */
export const SongPanel: React.FC<SongPanelProps> = ({
  fid,
  open,
  onClose,
  newSection,
  newSectionLabel,
  newSectionHint,
  readPlace,
  onGoTo,
  fileSections = [],
  bpm,
  pages = [],
  container
}) => {
  const presence = usePresence(open)
  const sheetDrag = useSheetDrag(onClose)
  const [page, setPage] = useState('sections')
  const [name, setName] = useState('')
  const sections = [...useRecords('section', fid)].sort(byPosition)

  if (!presence.mounted || !container) return null

  const addSection = (e: React.FormEvent): void => {
    e.preventDefault()
    if (!newSection) return
    const place = { ...newSection, ...readPlace?.() }
    const fallback = newSection.bars ?? `Section ${sections.length + 1}`
    saveRecord({ id: newId(), kind: 'section', fid, ...place, name: name.trim() || fallback })
    setName('')
  }

  const tabs = [
    { id: 'sections', label: 'Sections' },
    { id: 'notes', label: 'Notes' },
    ...pages,
    { id: 'takes', label: 'Takes' }
  ]

  return createPortal(
    <aside
      className="song-panel"
      data-sheet
      data-closing={presence.closing || undefined}
      aria-label="Practice panel"
    >
      <div className="song-panel-header" {...sheetDrag}>
        <span className="sheet-grip" aria-hidden="true" />
        <div className="song-panel-tabs" role="tablist">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={page === t.id}
              className={page === t.id ? 'on' : ''}
              onClick={() => setPage(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <button type="button" className="icon-btn ghost" onClick={onClose} aria-label="Close panel">
          <X size={18} />
        </button>
      </div>

      <div className="song-panel-body">
        {page === 'sections' && (
          <>
            {newSection ? (
              <form onSubmit={addSection} className="section-form">
                <input
                  className="field-input"
                  placeholder={`Name, for example Solo`}
                  aria-label="New section name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <button type="submit" className="btn btn-primary btn-small">
                  <Plus size={14} /> {newSectionLabel}
                </button>
              </form>
            ) : (
              <p className="panel-hint">{newSectionHint}</p>
            )}
            <ul className="section-list">
              {sections.map((s) => (
                <SectionItem key={s.id} section={s} bpm={bpm} onGoTo={() => onGoTo(s)} />
              ))}
            </ul>
            {fileSections.length > 0 && (
              <>
                <h4>Marked in this file</h4>
                <ul className="section-list">
                  {fileSections.map((s) => (
                    <li key={s.key} className="section-item">
                      <button type="button" className="section-go" onClick={s.onGo}>
                        <Play size={14} />
                        <span className="section-name">{s.name}</span>
                        <span className="section-detail">{s.detail}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
        {page === 'notes' && <NotesPage fid={fid} bpm={bpm} />}
        {pages.find((p) => p.id === page)?.content}
        {page === 'takes' && <Takes fid={fid} />}
      </div>
    </aside>,
    container
  )
}
