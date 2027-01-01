import React, { useEffect, useState } from 'react'
import { Icons } from '../components/Icons'
import { Modal } from '../components/Modal'
import { Loader } from '../components/Loader'
import { useAuth } from '../context/AuthContext'
import { api } from '../services/api'
import { getIdleMinutes, setIdleMinutes } from '../services/practiceTimer'
import { ISettings } from '../../../shared/types'
import { SelectField } from '../components/SelectField'
import { capoOptions } from '../components/selectOptions'
import { showError } from '../services/dialogs'

const CAPO_OPTIONS = capoOptions(Array.from({ length: 13 }, (_, capo) => capo))
const SORT_OPTIONS = [
  { value: 'alpha', label: 'Alphabetical (A-Z)' },
  { value: 'time', label: 'Practice Time (Most Time)' },
  { value: 'played', label: 'Most Played (Times Opened)' },
  { value: 'recent', label: 'Recently Accessed' },
  { value: 'created', label: 'Recently Added' },
  { value: 'artist', label: 'Artist' }
]
const FILE_TYPE_OPTIONS = [
  { value: 'all', label: 'All Files' },
  { value: 'pdf', label: 'PDF' },
  { value: 'gp', label: 'Guitar Pro' },
  { value: 'txt', label: 'Text' }
]

interface SettingsModalProps {
  onBackup: () => void
  onShortcuts: () => void
  onClose: () => void
  onSave: () => void
}

const DEFAULT_SETTINGS: ISettings = {
  defaultSortMode: 'alpha',
  defaultSortDirection: 'asc',
  defaultTuning: '',
  defaultCapo: undefined
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  onClose,
  onSave,
  onBackup,
  onShortcuts
}) => {
  const { logout } = useAuth()
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [savedSettings, setSavedSettings] = useState(DEFAULT_SETTINGS)
  const [idleMinutes, setIdleDraft] = useState(getIdleMinutes)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const loadSettings = async (): Promise<void> => {
      try {
        const s = await api.getSettings()
        if (s) {
          setSettings(s)
          setSavedSettings(s)
        }
      } catch (err) {
        console.error('Failed to load settings', err)
      } finally {
        setLoading(false)
      }
    }
    loadSettings()
  }, [])

  const handleSave = async (): Promise<void> => {
    setSaving(true)
    try {
      const res = await api.saveSettings(settings)
      if (!res.success) throw new Error(res.error)
      setIdleMinutes(idleMinutes)
      onSave() // Notify parent to refresh
      onClose()
    } catch (err) {
      console.error('Failed to save settings', err)
      showError('The settings could not be saved', err)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <Modal label="Settings" onClose={onClose}>
        <div className="modal-body" style={{ padding: 40 }}>
          <Loader label="Loading settings" />
        </div>
      </Modal>
    )
  }

  return (
    <Modal
      label="Settings"
      onClose={onClose}
      width={720}
      locked={saving || settings !== savedSettings || idleMinutes !== getIdleMinutes()}
    >
      <div className="modal-header">
        <h3 className="modal-title">Settings</h3>
        <button type="button" className="icon-btn ghost" onClick={onClose} aria-label="Close">
          <Icons.X size={20} />
        </button>
      </div>

      <div className="modal-body wide-form">
        <div className="field">
          <label className="field-label">Default Sort Mode</label>
          <SelectField
            aria-label="Default sort mode"
            value={settings.defaultSortMode}
            options={SORT_OPTIONS}
            onChange={(mode) =>
              setSettings({ ...settings, defaultSortMode: mode as ISettings['defaultSortMode'] })
            }
          />
        </div>

        <div className="field">
          <label className="field-label">Default Tuning Filter</label>
          <input
            type="text"
            placeholder="e.g. Standard"
            value={settings.defaultTuning || ''}
            onChange={(e) => setSettings({ ...settings, defaultTuning: e.target.value })}
            className="field-input"
          />
          <small className="field-hint">Leave empty for no default filter</small>
        </div>

        <div className="field">
          <label className="field-label">Default Capo Filter</label>
          <SelectField
            aria-label="Default capo filter"
            value={settings.defaultCapo === undefined ? '' : String(settings.defaultCapo)}
            options={CAPO_OPTIONS}
            onChange={(capo) =>
              setSettings({ ...settings, defaultCapo: capo === '' ? undefined : Number(capo) })
            }
          />
        </div>

        <div className="field">
          <label className="field-label">Default File Type</label>
          <SelectField
            aria-label="Default file type"
            value={settings.defaultFileType || 'all'}
            options={FILE_TYPE_OPTIONS}
            onChange={(type) =>
              setSettings({ ...settings, defaultFileType: type as ISettings['defaultFileType'] })
            }
          />
        </div>

        <div className="field">
          <label className="check-row">
            <input
              type="checkbox"
              checked={!!settings.pdfAlwaysFullscreen}
              onChange={(e) => {
                const checked = e.target.checked
                setSettings({ ...settings, pdfAlwaysFullscreen: checked })
                try {
                  localStorage.setItem('guitar_pdf_always_fullscreen', String(checked))
                } catch {
                  // ignore
                }
              }}
            />
            <span>Always open tabs in fullscreen</span>
          </label>
          <small className="field-hint" style={{ marginLeft: 32 }}>
            Automatically expands PDF and Guitar Pro viewers to fullscreen when opening a tab
          </small>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="idle-minutes">
            Pause the practice timer
          </label>
          <SelectField
            id="idle-minutes"
            value={String(idleMinutes)}
            options={[
              ...[...new Set([2, 5, 10, 20, 30, idleMinutes])]
                .filter((m) => m > 0)
                .sort((a, b) => a - b)
                .map((m) => ({ value: String(m), label: `After ${m} idle minutes` })),
              { value: '0', label: 'Never by itself' }
            ]}
            onChange={(minutes) => setIdleDraft(Number(minutes))}
          />
          <small className="field-hint">
            Idle means no playing and no input. Applies to this device
          </small>
        </div>

        <div className="tool-actions full-row">
          <button type="button" className="btn btn-quiet btn-small" onClick={onBackup}>
            Backup and import
          </button>
          <button type="button" className="btn btn-quiet btn-small" onClick={onShortcuts}>
            Keyboard shortcuts
          </button>
          <button
            type="button"
            className="btn btn-quiet btn-small phone-only"
            onClick={() => void logout()}
          >
            <Icons.LogOut size={15} /> Sign out
          </button>
        </div>
      </div>

      <div className="modal-actions">
        <button onClick={onClose} className="btn btn-quiet">
          Cancel
        </button>
        <button onClick={handleSave} disabled={saving} className="btn btn-primary">
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </div>
    </Modal>
  )
}
