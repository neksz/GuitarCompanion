import React, { Suspense, useEffect } from 'react'
import { api } from '../services/api'
import { notifyLibraryChanged, RECONNECTED } from '../services/connection'
import { playSessionService } from '../services/PlaySessionService'
import { practiceStore } from '../services/practiceStore'
import { DRAFT_RETRY_MS, hasDrafts, recoverDrafts } from '../services/practiceTimer'
import { closeTab, useViewerStore } from '../services/viewerStore'
import { Presence } from '../components/Presence'
import { ScreenPending } from '../components/Loader'
import { Modal } from '../components/Modal'
import { GpViewer, PdfViewer, TextViewer } from './lazyScreens'

/** Adds the time of a session that was cut off to its tab as well. */
async function addTimeToTab({ fid, dur }: { fid: string; dur: number }): Promise<void> {
  const tab = (await api.getFiles()).find((t) => t.id === fid)
  if (!tab) return
  const secondsPlayed = (tab.attributes?.secondsPlayed || 0) + dur
  await api.updateAttributes(fid, { secondsPlayed })
}

// Phones close the open tab with their back button. That only works with a history entry to go
// back from, so one is added while a tab is open.
const hasBackEntry = (): boolean => !!window.history.state?.openTab

function useBackButton(): void {
  useEffect(() => {
    const unsubscribe = useViewerStore.subscribe((state) => {
      if (state.active && !hasBackEntry()) window.history.pushState({ openTab: true }, '')
      // Moving on to the next song closes one tab and opens another, and keeps the entry
      else if (!state.active && !state.openingId && hasBackEntry()) window.history.back()
    })
    const handleBack = (): void => {
      if (!hasBackEntry() && useViewerStore.getState().active) closeTab()
    }
    window.addEventListener('popstate', handleBack)
    return () => {
      unsubscribe()
      window.removeEventListener('popstate', handleBack)
    }
  }, [])
}

/** Shows the open tab on top of whatever screen it was opened from. */
export const TabViewerHost: React.FC = () => {
  const active = useViewerStore((s) => s.active)
  const error = useViewerStore((s) => s.error)
  useBackButton()

  useEffect(() => {
    const syncAll = (): void => {
      practiceStore.sync()
      playSessionService.store.sync()
    }
    syncAll()
    window.addEventListener(RECONNECTED, syncAll)

    let retry: ReturnType<typeof setTimeout> | null = null
    const recover = async (): Promise<void> => {
      if ((await recoverDrafts(addTimeToTab)) > 0) notifyLibraryChanged()
      // One that was written a moment ago could still belong to another window
      if (hasDrafts() && !useViewerStore.getState().active) {
        retry = setTimeout(recover, DRAFT_RETRY_MS)
      }
    }
    recover()
    return () => {
      window.removeEventListener(RECONNECTED, syncAll)
      if (retry) clearTimeout(retry)
    }
  }, [])

  const dismissError = (): void => useViewerStore.setState({ error: null })
  const onClose = (): void => void closeTab()
  const common = active && {
    key: active.tab.id,
    tab: active.tab,
    name: active.name,
    data: active.data,
    resume: active.resume,
    section: active.section,
    onClose
  }

  return (
    <>
      <Presence>
        {active && common && (
          <Suspense fallback={<ScreenPending />}>
            {active.kind === 'pdf' ? (
              <PdfViewer {...common} key={common.key} />
            ) : active.kind === 'gp' ? (
              <GpViewer {...common} key={common.key} />
            ) : (
              <TextViewer {...common} key={common.key} />
            )}
          </Suspense>
        )}
      </Presence>
      <Presence>
        {error && (
          <Modal label="Could not open the tab" onClose={dismissError} role="alertdialog">
            <div className="modal-header">
              <h3 className="modal-title">Could not open the tab</h3>
            </div>
            <div className="modal-body">
              <p className="modal-message">{error}</p>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-primary" onClick={dismissError}>
                OK
              </button>
            </div>
          </Modal>
        )}
      </Presence>
    </>
  )
}
