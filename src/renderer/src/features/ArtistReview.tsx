import React, { useState } from 'react'
import { createPortal } from 'react-dom'
import { titleOf } from '../../../shared/tabName'
import type { ITabAttributes } from '../../../shared/types'
import { Icons } from '../components/Icons'
import { Modal } from '../components/Modal'
import { api } from '../services/api'
import type { IArtistQuestion } from '../services/artists'
import { notifyLibraryChanged } from '../services/connection'
import { showError } from '../services/dialogs'

interface ArtistReviewProps {
  questions: IArtistQuestion[]
  onClose: () => void
}

interface IAnswer {
  artist: string
  /** The name on the page made the tab, and is not the artist. */
  maker?: string
}

/** Asks about the artists that the files leave open. Nothing is saved until it is confirmed. */
export const ArtistReview: React.FC<ArtistReviewProps> = ({ questions, onClose }) => {
  const [answers, setAnswers] = useState<Record<string, IAnswer>>(() =>
    Object.fromEntries(questions.map((q) => [q.tab.id, { artist: q.artist ?? '' }]))
  )
  const [saved, setSaved] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [shown, setShown] = useState<IArtistQuestion | null>(null)
  const open = questions.filter((q) => !saved.includes(q.tab.id))
  const answer = (id: string, value: IAnswer): void =>
    setAnswers((current) => ({ ...current, [id]: value }))
  const count = open.filter((q) => answers[q.tab.id].artist.trim()).length

  const handleSave = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    setSaving(true)
    const done: string[] = []
    try {
      for (const { tab } of open) {
        const { artist, maker } = answers[tab.id]
        const details: ITabAttributes = {
          ...(artist.trim() ? { artist: artist.trim() } : {}),
          ...(maker ? { arranger: maker } : {})
        }
        if (Object.keys(details).length > 0) {
          const res = await api.updateAttributes(tab.id, details)
          if (!res.success) throw new Error(res.error || 'Could not save')
        }
        done.push(tab.id)
      }
      onClose()
    } catch (err) {
      // What was saved does not have to be answered again
      setSaved((current) => [...current, ...done])
      showError('Not all artists could be saved', err)
    } finally {
      setSaving(false)
      if (done.length > 0) notifyLibraryChanged()
    }
  }

  return (
    <>
      {shown &&
        createPortal(
          <div className="preview-fullscreen page-preview" onClick={() => setShown(null)}>
            <img src={shown.picture} alt={`First page of ${titleOf(shown.tab)}`} />
            <button type="button" className="btn btn-quiet btn-small">
              Close
            </button>
          </div>,
          // Next to the dialog, and above it
          document.fullscreenElement || document.body
        )}
      <Modal
        label="Check the artists"
        onClose={shown ? () => setShown(null) : onClose}
        width={620}
        locked={!shown}
      >
        <div className="modal-header">
          <h3 className="modal-title">Check the artists</h3>
          <button
            type="button"
            className="icon-btn ghost"
            onClick={onClose}
            disabled={saving}
            aria-label="Close without saving"
          >
            <Icons.X size={20} />
          </button>
        </div>
        <form onSubmit={handleSave} style={{ display: 'contents' }}>
          <div className="modal-body artist-review">
            <p className="modal-message">
              These files don&apos;t make clear who the artist is. Leave a field empty to skip the
              tab.
            </p>
            {open.map((question) => {
              const { tab, artist, options, heading, picture } = question
              const { artist: value, maker } = answers[tab.id]
              const inputId = `artist-${tab.id}`
              return (
                <div className="field" key={tab.id}>
                  <label className="field-label" htmlFor={inputId}>
                    {titleOf(tab)}
                  </label>
                  {picture ? (
                    <button
                      type="button"
                      className="page-peek"
                      title="Show the whole page"
                      aria-label={`Show the first page of ${titleOf(tab)}`}
                      onClick={() => setShown(question)}
                    >
                      <img src={picture} alt={`The page says: ${heading.join(', ')}`} />
                    </button>
                  ) : (
                    <small className="field-hint">On the page: {heading.join(' · ')}</small>
                  )}
                  <input
                    id={inputId}
                    type="text"
                    className="field-input"
                    placeholder="Artist"
                    value={value}
                    disabled={saving}
                    onChange={(e) => answer(tab.id, { artist: e.target.value })}
                  />
                  <div className="artist-options">
                    {options
                      .filter((option) => option !== value)
                      .map((option) => (
                        <button
                          type="button"
                          key={option}
                          className="btn btn-quiet btn-small"
                          disabled={saving}
                          onClick={() => answer(tab.id, { artist: option })}
                        >
                          {option}
                        </button>
                      ))}
                    {artist && !maker && (
                      <button
                        type="button"
                        className="link-btn"
                        disabled={saving}
                        onClick={() => answer(tab.id, { artist: '', maker: artist })}
                      >
                        {artist} only made the tab
                      </button>
                    )}
                    {maker && (
                      <small className="field-hint">
                        {maker} will be remembered as somebody who makes tabs
                      </small>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
          <div className="modal-actions">
            <button type="button" className="btn btn-quiet" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : count > 0 ? `Save ${count}` : 'Done'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  )
}
