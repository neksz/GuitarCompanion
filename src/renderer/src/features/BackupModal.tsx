import React, { useState } from 'react'
import { Download, Upload } from 'lucide-react'
import { Modal } from '../components/Modal'
import {
  createBackup,
  importBackup,
  openBackup,
  saveBlob,
  type IImportResult,
  type ImportOptions,
  type IOpenBackup
} from '../services/backup'
import { useConnection } from '../services/connection'

const count = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`
const messageOf = (err: unknown): string => (err instanceof Error ? err.message : String(err))

const EXISTING: { value: ImportOptions['existing']; label: string; hint: string }[] = [
  { value: 'keep', label: 'Keep mine', hint: 'Only adds what is missing.' },
  {
    value: 'replace',
    label: 'Use the details from the backup',
    hint: 'Tuning, tags, status, notes and sections go back to how they were.'
  },
  { value: 'copy', label: 'Add them again as copies', hint: 'You will have both files.' }
]

const Failed: React.FC<{ names: string[] }> = ({ names }) =>
  names.length === 0 ? null : (
    <p className="tool-wrong">
      Did not work: {names.slice(0, 8).join(', ')}
      {names.length > 8 && ` and ${names.length - 8} more`}.
    </p>
  )

/** The whole library in one file, and back. */
export const BackupModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const online = useConnection((s) => s.online)
  const [progress, setProgress] = useState<{ text: string; done: number; total: number } | null>(
    null
  )
  const [opened, setOpened] = useState<IOpenBackup | null>(null)
  const [options, setOptions] = useState<ImportOptions>({ existing: 'keep', settings: true })
  const [result, setResult] = useState<IImportResult | null>(null)
  const [exported, setExported] = useState<{ failed: string[] } | null>(null)
  const [error, setError] = useState('')

  const run = async (text: string, action: () => Promise<void>): Promise<void> => {
    setError('')
    setExported(null)
    setProgress({ text, done: 0, total: 0 })
    try {
      await action()
    } catch (err) {
      setError(messageOf(err))
    } finally {
      setProgress(null)
    }
  }
  const report = (text: string, done: number, total: number): void =>
    setProgress({ text, done, total })

  const doExport = (): Promise<void> =>
    run('Getting everything ready', async () => {
      const { blob, fileName, failed } = await createBackup(report)
      saveBlob(blob, fileName)
      setExported({ failed })
    })
  const choose = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) void run('Reading the backup', async () => setOpened(await openBackup(file)))
  }
  const doImport = (): Promise<void> =>
    run('Starting', async () => {
      if (opened) setResult(await importBackup(opened, options, report))
    })

  const finish = (): void => {
    // Settings and the metronome are only read when the app starts
    if (result && options.settings) window.location.reload()
    else onClose()
  }

  return (
    <Modal label="Backup" onClose={finish} width={480} locked={!!progress || !!opened}>
      <div className="modal-header">
        <h3 className="modal-title">{opened ? 'Import a backup' : 'Backup'}</h3>
      </div>
      <div className="modal-body backup-body">
        {progress ? (
          <div role="status">
            <p className="modal-message">
              {progress.text}
              {progress.total > 0 && ` (${progress.done} of ${progress.total})`}
            </p>
            <progress
              max={progress.total || 1}
              value={progress.total ? progress.done : undefined}
            />
            <p className="panel-hint">Keep the app open until this is done.</p>
          </div>
        ) : result ? (
          <>
            <p className="modal-message">
              Import finished. {count(result.added, 'tab')} added
              {result.updated > 0 && `, ${result.updated} updated`}. Practice history, sections,
              notes, routines and setlists are back.
            </p>
            <Failed names={result.failed} />
            {result.failed.length > 0 && (
              <p className="panel-hint">You can import the same file again to add the rest.</p>
            )}
          </>
        ) : opened ? (
          <>
            <p className="modal-message">
              Made on {new Date(opened.backup.exportedAt).toLocaleDateString()}, with{' '}
              {count(opened.backup.tabs.length, 'tab')} and{' '}
              {count(opened.backup.sessions.length, 'practice session')}.
            </p>
            <p className="modal-message">
              {count(opened.missing.length, 'tab')} will be added.
              {opened.known.size > 0 &&
                ` ${count(opened.known.size, 'tab is', 'tabs are')} already in your library.`}
            </p>
            {opened.known.size > 0 && (
              <fieldset className="choice-list">
                <legend>What should happen with those?</legend>
                {EXISTING.map((choice) => (
                  <label key={choice.value} className="check-row">
                    <input
                      type="radio"
                      name="existing"
                      checked={options.existing === choice.value}
                      onChange={() => setOptions({ ...options, existing: choice.value })}
                    />
                    <span>
                      {choice.label}
                      <small>{choice.hint}</small>
                    </span>
                  </label>
                ))}
              </fieldset>
            )}
            <label className="check-row">
              <input
                type="checkbox"
                checked={options.settings}
                onChange={(e) => setOptions({ ...options, settings: e.target.checked })}
              />
              Also bring back the settings
            </label>
          </>
        ) : (
          <>
            <p className="modal-message">
              One file with all your tabs and their details, practice history, sections, notes,
              drawings, routines, setlists, recordings and settings.
            </p>
            {!online && <p className="tool-wrong">You need a connection to MEGA for this.</p>}
            <div className="tool-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={doExport}
                disabled={!online}
              >
                <Download size={16} /> Save a backup
              </button>
              <label className={`btn btn-quiet ${online ? '' : 'disabled'}`}>
                <Upload size={16} /> Import a backup
                <input
                  type="file"
                  accept=".zip,application/zip"
                  className="visually-hidden"
                  onChange={choose}
                  disabled={!online}
                />
              </label>
            </div>
            {exported && (
              <p className="modal-message" role="status">
                {exported.failed.length === 0
                  ? 'The backup is complete.'
                  : 'The backup was saved, but some files are missing from it.'}
              </p>
            )}
            <Failed names={exported?.failed ?? []} />
          </>
        )}
        {error && <p className="tool-wrong">{error}</p>}
      </div>
      {!progress && (
        <div className="modal-actions">
          {opened && !result && (
            <button type="button" className="btn btn-quiet" onClick={() => setOpened(null)}>
              Cancel
            </button>
          )}
          {opened && !result ? (
            <button type="button" className="btn btn-primary" onClick={doImport}>
              Import
            </button>
          ) : (
            <button
              type="button"
              className={`btn ${result ? 'btn-primary' : 'btn-quiet'}`}
              onClick={finish}
            >
              {result ? 'Done' : 'Close'}
            </button>
          )}
        </div>
      )}
    </Modal>
  )
}
