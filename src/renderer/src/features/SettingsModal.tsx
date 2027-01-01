import React, { useEffect, useState } from 'react'
import { Icons } from '../components/Icons'
import { Modal } from '../components/Modal'
import { Loader } from '../components/Loader'
import { api } from '../services/api'
import { getIdleMinutes, setIdleMinutes } from '../services/practiceTimer'
import { ISettings } from '../../../shared/types'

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
      alert('Failed to save settings')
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
          <select
            value={settings.defaultSortMode}
            onChange={(e) =>
              setSettings({
                ...settings,
                defaultSortMode: e.target.value as ISettings['defaultSortMode']
              })
            }
            className="field-input"
          >
            <option value="alpha">Alphabetical (A-Z)</option>
            <option value="time">Practice Time (Most Time)</option>
            <option value="played">Most Played (Times Opened)</option>
            <option value="recent">Recently Accessed</option>
            <option value="created">Recently Added</option>
            <option value="artist">Artist</option>
          </select>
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
          <input
            type="number"
            min="0"
            max="12"
            placeholder="e.g. 0"
            value={settings.defaultCapo === undefined ? '' : settings.defaultCapo}
            onChange={(e) => {
              const val = e.target.value === '' ? undefined : Number(e.target.value)
              setSettings({ ...settings, defaultCapo: val })
            }}
            className="field-input"
          />
          <small className="field-hint">Leave empty for no default filter</small>
        </div>

        <div className="field">
          <label className="field-label">Default File Type</label>
          <select
            value={settings.defaultFileType || 'all'}
            onChange={(e) =>
              setSettings({
                ...settings,
                defaultFileType: e.target.value as ISettings['defaultFileType']
              })
            }
            className="field-input"
          >
            <option value="all">All Files</option>
            <option value="pdf">PDF</option>
            <option value="gp">Guitar Pro</option>
            <option value="txt">Text</option>
          </select>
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
          <select
            id="idle-minutes"
            className="field-input"
            value={idleMinutes}
            onChange={(e) => setIdleDraft(Number(e.target.value))}
          >
            {[...new Set([2, 5, 10, 20, 30, idleMinutes])]
              .filter((m) => m > 0)
              .sort((a, b) => a - b)
              .map((m) => (
                <option key={m} value={m}>
                  After {m} idle minutes
                </option>
              ))}
            <option value={0}>Never by itself</option>
          </select>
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
