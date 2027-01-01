import React, { useState } from 'react'
import { CloudDownload, UserSearch, X } from 'lucide-react'
import type { IGuitarTab, ITabAttributes } from '../../../shared/types'
import { TUNINGS } from '../../../shared/music'
import { Loader } from '../components/Loader'
import { api } from '../services/api'
import { notifyLibraryChanged } from '../services/connection'
import { newId, saveRecord, useRecords } from '../services/practiceStore'
import { keepOffline } from '../services/offlineTabs'
import { findArtists, type IArtistQuestion } from '../services/artists'
import { Presence } from '../components/Presence'
import { ArtistReview } from './ArtistReview'
import { SelectField } from '../components/SelectField'
import { toOptions } from '../components/selectOptions'

const STATUS_OPTIONS = toOptions(['To Learn', 'Learning', 'Learned', 'None'])
const TUNING_OPTIONS = toOptions(TUNINGS.map((t) => t.name))

interface BulkBarProps {
  tabs: IGuitarTab[]
  shownCount: number
  tags: string[]
  onSelectAll: () => void
  onDone: () => void
}

/** Changes every selected tab at once. */
export const BulkBar: React.FC<BulkBarProps> = ({
  tabs,
  shownCount,
  tags,
  onSelectAll,
  onDone
}) => {
  const setlists = useRecords('setlist')
  const [progress, setProgress] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [questions, setQuestions] = useState<IArtistQuestion[]>([])

  const forEach = async (
    action: (tab: IGuitarTab) => Promise<string | undefined>
  ): Promise<void> => {
    setMessage('')
    let failed = 0
    let reason = ''
    for (const [index, tab] of tabs.entries()) {
      setProgress(`Saving ${index + 1} of ${tabs.length}`)
      const error = await action(tab)
      if (error) {
        failed++
        reason = error
      }
    }
    setProgress(null)
    setMessage(
      failed > 0
        ? `${failed} of ${tabs.length} did not work: ${reason}`
        : `Changed ${tabs.length} ${tabs.length === 1 ? 'tab' : 'tabs'}.`
    )
    notifyLibraryChanged()
  }
  const change = (attributes: (tab: IGuitarTab) => ITabAttributes): Promise<void> =>
    forEach(async (tab) => {
      const res = await api.updateAttributes(tab.id, attributes(tab))
      return res.success ? undefined : res.error || 'Could not save'
    })
  const handleFindArtists = async (): Promise<void> => {
    const missing = tabs.filter((tab) => !tab.attributes?.artist?.trim())
    setMessage('')
    if (missing.length === 0) return setMessage('These tabs all have an artist.')
    const { found, errors, questions } = await findArtists(missing, (done) =>
      setProgress(`Reading ${done} of ${missing.length}`)
    )
    setProgress(null)
    setQuestions(questions)
    setMessage(
      `Found the artist of ${found} of ${missing.length} ${missing.length === 1 ? 'tab' : 'tabs'}.` +
        (errors.length > 0 ? ` ${errors.length} did not work: ${errors.at(-1)}` : '')
    )
    notifyLibraryChanged()
  }
  const addToSetlist = (id: string): void => {
    const known = setlists.find((s) => s.id === id)
    const setlist = known ?? {
      id: newId(),
      kind: 'setlist' as const,
      name: 'New setlist',
      fids: []
    }
    const fids = [...new Set([...setlist.fids, ...tabs.map((t) => t.id)])]
    void saveRecord({ ...setlist, fids })
    setMessage(`Added to "${setlist.name}". Setlists are in the learning list.`)
  }
  const tagsOf = (tab: IGuitarTab): string[] => tab.attributes?.tags || []
  const usedTags = [...new Set(tabs.flatMap(tagsOf))].sort()
  const nothing = tabs.length === 0

  return (
    <div className="bulk-bar" role="region" aria-label="Change several tabs">
      <div className="bulk-head">
        <strong>{tabs.length} selected</strong>
        {tabs.length < shownCount && (
          <button type="button" className="link-btn" onClick={onSelectAll}>
            Select all {shownCount}
          </button>
        )}
        <span className="bulk-message" role="status">
          {message}
        </span>
        <button
          type="button"
          className="icon-btn ghost"
          onClick={onDone}
          disabled={!!progress}
          aria-label="Stop selecting"
        >
          <X size={18} />
        </button>
      </div>
      {progress ? (
        <Loader label={progress} />
      ) : (
        <div className="bulk-actions">
          <SelectField
            aria-label="Set status"
            placeholder="Status…"
            value=""
            disabled={nothing}
            options={STATUS_OPTIONS}
            onChange={(status) => change(() => ({ status }))}
          />
          <SelectField
            aria-label="Set tuning"
            placeholder="Tuning…"
            value=""
            disabled={nothing}
            options={TUNING_OPTIONS}
            onChange={(tuning) => change(() => ({ tuning }))}
          />
          <SelectField
            aria-label="Add a tag"
            placeholder="Add tag…"
            creatable
            value=""
            disabled={nothing}
            options={toOptions(tags)}
            onChange={(tag) => change((tab) => ({ tags: [...new Set([...tagsOf(tab), tag])] }))}
          />
          {usedTags.length > 0 && (
            <SelectField
              aria-label="Remove a tag"
              placeholder="Remove tag…"
              value=""
              options={toOptions(usedTags)}
              onChange={(tag) => change((tab) => ({ tags: tagsOf(tab).filter((t) => t !== tag) }))}
            />
          )}
          <SelectField
            aria-label="Add to a setlist"
            placeholder="Setlist…"
            value=""
            disabled={nothing}
            options={[
              ...setlists.map((s) => ({ value: s.id, label: s.name })),
              { value: 'new', label: 'New setlist' }
            ]}
            onChange={addToSetlist}
          />
          <button
            type="button"
            className="btn btn-quiet btn-small"
            disabled={nothing}
            onClick={() => forEach((tab) => keepOffline(tab.id))}
          >
            <CloudDownload size={15} /> Keep offline
          </button>
          <button
            type="button"
            className="btn btn-quiet btn-small"
            disabled={nothing}
            title="Reads the artist from the files of tabs that have none"
            onClick={() => void handleFindArtists()}
          >
            <UserSearch size={15} /> Find artists
          </button>
        </div>
      )}
      <Presence>
        {questions.length > 0 && (
          <ArtistReview questions={questions} onClose={() => setQuestions([])} />
        )}
      </Presence>
    </div>
  )
}
