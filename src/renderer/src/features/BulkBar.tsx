import React, { useState } from 'react'
import { CloudDownload, X } from 'lucide-react'
import type { IGuitarTab, ITabAttributes } from '../../../shared/types'
import { TUNINGS } from '../../../shared/music'
import { Loader } from '../components/Loader'
import { api } from '../services/api'
import { notifyLibraryChanged } from '../services/connection'
import { newId, saveRecord, useRecords } from '../services/practiceStore'
import { keepOffline } from '../services/offlineTabs'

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
  const [newTag, setNewTag] = useState('')
  const [progress, setProgress] = useState<string | null>(null)
  const [message, setMessage] = useState('')

  const forEach = async (
    action: (tab: IGuitarTab) => Promise<string | undefined>
  ): Promise<void> => {
    setMessage('')
    let failed = 0
    let reason = ''
    for (const [index, tab] of tabs.entries()) {
      setProgress(`${index + 1} of ${tabs.length}`)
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
        <Loader label={`Saving ${progress}`} />
      ) : (
        <div className="bulk-actions">
          <select
            className="field-input"
            aria-label="Set status"
            value=""
            disabled={nothing}
            onChange={(e) => {
              const status = e.target.value
              void change(() => ({ status }))
            }}
          >
            <option value="" disabled>
              Status…
            </option>
            {['To Learn', 'Learning', 'Learned', 'None'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select
            className="field-input"
            aria-label="Set tuning"
            value=""
            disabled={nothing}
            onChange={(e) => {
              const tuning = e.target.value
              void change(() => ({ tuning }))
            }}
          >
            <option value="" disabled>
              Tuning…
            </option>
            {TUNINGS.map((t) => (
              <option key={t.name}>{t.name}</option>
            ))}
          </select>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const tag = newTag.trim()
              if (!tag) return
              setNewTag('')
              void change((tab) => ({ tags: [...new Set([...tagsOf(tab), tag])] }))
            }}
          >
            <input
              className="field-input"
              list="bulk-tags"
              placeholder="Add a tag"
              aria-label="Tag to add"
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
            />
            <datalist id="bulk-tags">
              {tags.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
            <button
              type="submit"
              className="btn btn-quiet btn-small"
              disabled={nothing || !newTag.trim()}
            >
              Add
            </button>
          </form>
          {usedTags.length > 0 && (
            <select
              className="field-input"
              aria-label="Remove a tag"
              value=""
              onChange={(e) => {
                const tag = e.target.value
                void change((tab) => ({ tags: tagsOf(tab).filter((t) => t !== tag) }))
              }}
            >
              <option value="" disabled>
                Remove a tag…
              </option>
              {usedTags.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          )}
          <select
            className="field-input"
            aria-label="Add to a setlist"
            value=""
            disabled={nothing}
            onChange={(e) => addToSetlist(e.target.value)}
          >
            <option value="" disabled>
              Add to setlist…
            </option>
            {setlists.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
            <option value="new">New setlist</option>
          </select>
          <button
            type="button"
            className="btn btn-quiet btn-small"
            disabled={nothing}
            onClick={() => forEach((tab) => keepOffline(tab.id))}
          >
            <CloudDownload size={15} /> Keep offline
          </button>
        </div>
      )}
    </div>
  )
}
