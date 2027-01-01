import React, { Suspense, useEffect, useState } from 'react'
import { IGuitarTab, ITabAttributes } from '../../../shared/types'
import { UploadModal } from './UploadModal'
import { ConfirmationModal } from './ConfirmationModal'
import { GpViewer, PdfViewer, preloadScreens } from './lazyScreens'
import { Icons } from '../components/Icons'
import { api } from '../services/api'
import { openTabFile } from '../services/tabOpening'
import { playSessionService } from '../services/PlaySessionService'
import { useMetronomeStore } from '../utils/useMetronomeStore'
import { extractAllTags, getTagColor } from '../utils/tagUtils'
import { DarkSelect, DarkMultiSelect } from '../components/DarkSelect'
import { getDarkSelectStyles } from '../components/darkSelectStyles'
import { TabContextMenu } from '../components/TabContextMenu'
import { Presence } from '../components/Presence'
import { ScreenPending, StrumLoader } from '../components/PluckedString'
import { useListFlip } from '../utils/useListFlip'
import { getFileType } from '../utils/fileType'
import { releaseBlobUrl } from '../utils/blobUrl'
import { TabRow, TabRowActions } from './TabRow'

/** Rows added at a time as the list is scrolled */
const PAGE_SIZE = 60

/** Keeps the objects of tabs that did not change, so their rows do not render again after a reload */
const reuseUnchanged = (previous: IGuitarTab[], next: IGuitarTab[]): IGuitarTab[] => {
  const byId = new Map(previous.map((t) => [t.id, t]))
  return next.map((tab) => {
    const old = byId.get(tab.id)
    return old && JSON.stringify(old) === JSON.stringify(tab) ? old : tab
  })
}

const toggleIn = (list: string[], value: string): string[] =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value]

interface FileBrowserProps {
  searchQuery?: string
  activeCategory: string
  onOpenSidebar?: () => void
  onSearch?: (query: string) => void
  refreshTrigger?: number
}

export const FileBrowser: React.FC<FileBrowserProps> = ({
  searchQuery = '',
  activeCategory = 'all',
  onOpenSidebar,
  onSearch,
  refreshTrigger
}) => {
  const [tabs, setTabs] = useState<IGuitarTab[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([])
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  const [selectedTuning, setSelectedTuning] = useState<string>('')
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' | null }>({
    key: '',
    direction: null
  })
  const [sortMode, setSortMode] = useState<'alpha' | 'created' | 'recent' | 'played' | 'time'>(
    'alpha'
  )
  const [capoFilter, setCapoFilter] = useState('')
  // Store regular File object for Web, and path for Electron
  const [uploadQueue, setUploadQueue] = useState<{ file: File; path: string }[]>([])
  const [currentUploadIndex, setCurrentUploadIndex] = useState(0)
  const [pdfAnalysis, setPdfAnalysis] = useState<{
    tuning: string
    capo: number
    tempo?: number
    previewBase64: string | null
  } | null>(null)
  const [editTab, setEditTab] = useState<IGuitarTab | null>(null)
  const [deleteTab, setDeleteTab] = useState<IGuitarTab | null>(null) // State for deletion confirmation
  const [fileTypeFilter, setFileTypeFilter] = useState<'all' | 'pdf' | 'gp' | 'txt'>('all') // File Type Filter
  const [pdfViewerUrl, setPdfViewerUrl] = useState<string | null>(null)
  const [pdfViewerName, setPdfViewerName] = useState<string>('')
  const [pdfViewerTab, setPdfViewerTab] = useState<IGuitarTab | null>(null)
  const [gpViewerData, setGpViewerData] = useState<ArrayBuffer | Uint8Array | string | null>(null)
  const [gpViewerName, setGpViewerName] = useState<string>('')
  const [gpViewerTab, setGpViewerTab] = useState<IGuitarTab | null>(null)
  const [openingTabId, setOpeningTabId] = useState<string | null>(null)
  const playSaved = React.useRef<Promise<void>>(Promise.resolve())
  const [contextMenu, setContextMenu] = useState<{
    tab: IGuitarTab
    x: number
    y: number
  } | null>(null)
  const [showFloatingSearch, setShowFloatingSearch] = useState(false)
  const isMetronomePlaying = useMetronomeStore((s) => s.isPlaying)
  const metronomeBpm = useMetronomeStore((s) => s.bpm)
  const containerRef = React.useRef<HTMLDivElement>(null)
  const searchBarRef = React.useRef<HTMLDivElement>(null)

  const handleScroll = React.useCallback(() => {
    if (!containerRef.current || !searchBarRef.current) return
    const containerRect = containerRef.current.getBoundingClientRect()
    const searchBarRect = searchBarRef.current.getBoundingClientRect()
    setShowFloatingSearch(searchBarRect.bottom <= containerRect.top + 10)
  }, [])

  const scrollToTop = (): void => {
    if (containerRef.current) {
      containerRef.current.scrollTo({ top: 0 })
      setShowFloatingSearch(false)
    }
  }

  useEffect(() => {
    handleScroll()
  }, [handleScroll, activeCategory])

  useEffect(() => {
    window.addEventListener('resize', handleScroll)
    return () => window.removeEventListener('resize', handleScroll)
  }, [handleScroll])

  // Listen for tempo updates from MetronomeModal / GpViewer
  useEffect(() => {
    const handleTempoSaved = (e: Event): void => {
      const customEvent = e as CustomEvent<{
        tabId: string
        tempo: number
        attributes?: ITabAttributes
      }>
      const { tabId, tempo, attributes } = customEvent.detail || {}
      if (!tabId) return

      setTabs((prev) =>
        prev.map((t) => {
          if (t.id === tabId) {
            return {
              ...t,
              attributes: {
                ...t.attributes,
                ...(attributes || {}),
                tempo
              }
            }
          }
          return t
        })
      )

      setPdfViewerTab((prev) => {
        if (prev && prev.id === tabId) {
          return {
            ...prev,
            attributes: {
              ...prev.attributes,
              ...(attributes || {}),
              tempo
            }
          }
        }
        return prev
      })

      setGpViewerTab((prev) => {
        if (prev && prev.id === tabId) {
          return {
            ...prev,
            attributes: {
              ...prev.attributes,
              ...(attributes || {}),
              tempo
            }
          }
        }
        return prev
      })
    }

    window.addEventListener('guitar-companion:tempo-saved', handleTempoSaved)
    return () => window.removeEventListener('guitar-companion:tempo-saved', handleTempoSaved)
  }, [])

  // Extract unique file types from current tabs
  const availableFileTypes = React.useMemo(() => {
    const types = new Set<string>()
    tabs.forEach((t) => {
      types.add(getFileType(t.name))
    })

    const options = [{ id: 'all', label: 'All' }]
    if (types.has('pdf')) options.push({ id: 'pdf', label: 'PDF' })
    if (types.has('gp')) options.push({ id: 'gp', label: 'Guitar Pro' })
    if (types.has('txt')) options.push({ id: 'txt', label: 'Text' })

    return options
  }, [tabs])

  const normalizeTabTunings = (files: IGuitarTab[]): IGuitarTab[] => {
    return files.map((tab) => {
      const t = (tab.attributes?.tuning || '').trim()
      if (/^standard\s+tuning$/i.test(t) || /^stamdadd\s+tuning$/i.test(t)) {
        const updatedAttrs = { ...tab.attributes, tuning: 'Standard' }
        api.updateAttributes(tab.id, updatedAttrs).catch((err) => {
          console.error('[FileBrowser] Failed to auto-migrate tuning for tab:', tab.name, err)
        })
        return { ...tab, attributes: updatedAttrs }
      }
      return tab
    })
  }

  const loadTabs = async (showSpinner = true): Promise<IGuitarTab[]> => {
    try {
      if (showSpinner) setLoading(true)
      const files = await api.getFiles()
      const normalizedFiles = normalizeTabTunings(files)
      setTabs((prev) => reuseUnchanged(prev, normalizedFiles))
      return normalizedFiles
    } catch (e) {
      console.error(e)
      return []
    } finally {
      if (showSpinner) setLoading(false)
    }
  }

  // Reload without hiding the list
  const handleRefresh = async (): Promise<void> => {
    if (refreshing) return
    setRefreshing(true)
    await loadTabs(false)
    setRefreshing(false)
  }

  // Load defaults from settings
  const applyDefaults = async (): Promise<void> => {
    try {
      const settings = await api.getSettings()
      if (settings) {
        if (settings.defaultSortMode) setSortMode(settings.defaultSortMode)
        if (settings.defaultTuning) {
          const norm =
            /^standard(?:\s+tuning)?$/i.test(settings.defaultTuning.trim()) ||
            /^stamdadd(?:\s+tuning)?$/i.test(settings.defaultTuning.trim())
              ? 'Standard'
              : settings.defaultTuning
          setSelectedTuning(norm)
        }
        if (settings.defaultCapo !== undefined) setCapoFilter(settings.defaultCapo.toString())
        if (settings.defaultFileType) setFileTypeFilter(settings.defaultFileType)
        if (settings.defaultStatusFilter && Array.isArray(settings.defaultStatusFilter)) {
          setSelectedStatuses(settings.defaultStatusFilter)
        }
      }
    } catch (err) {
      console.error('[FileBrowser] Failed to load default settings', err)
    }
  }

  useEffect(() => {
    if (refreshTrigger !== undefined) {
      applyDefaults()
    }
  }, [refreshTrigger])

  useEffect(() => {
    let isMounted = true
    let loaded = false

    // Auto-load tabs on mount, then apply defaults from settings once tabs are loaded
    const initialize = async (): Promise<void> => {
      const files = await loadTabs()
      loaded = files.length > 0
      if (isMounted) {
        await applyDefaults()
        preloadScreens()
      }
    }
    initialize()

    // For web version: retry loading if empty (session might still be restoring)
    const retryInterval = setInterval(async () => {
      if (!loaded) {
        console.log('[FileBrowser] Retrying tab load (session might still be restoring)...')
        const files = await api.getFiles()
        if (files.length > 0 && !loaded) {
          loaded = true
          if (isMounted) {
            const normalizedFiles = normalizeTabTunings(files)
            setTabs(normalizedFiles)
            setLoading(false)
            await applyDefaults()
          }
          clearInterval(retryInterval)
        }
      } else {
        clearInterval(retryInterval)
      }
    }, 1000)

    // Clean up interval after 10 seconds
    const timeoutId = setTimeout(() => clearInterval(retryInterval), 10000)

    return () => {
      isMounted = false
      clearInterval(retryInterval)
      clearTimeout(timeoutId)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>): Promise<void> => {
    const files = e.target.files
    if (!files || files.length === 0) return

    const newQueue: { file: File; path: string }[] = []

    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      const filePath = api.getFilePath(file) || ''
      newQueue.push({ file, path: filePath })
    }

    setUploadQueue(newQueue)
    setCurrentUploadIndex(0)

    // Reset input
    e.target.value = ''
  }

  const handleConfirmUpload = async (
    attributes: ITabAttributes,
    newFileName?: string
  ): Promise<void> => {
    const currentItem = uploadQueue[currentUploadIndex]
    if (!currentItem) return

    try {
      const uploadAttributes = {
        ...attributes,
        createdAt: new Date().toISOString()
      }

      // Use newFileName if provided, otherwise default to file name
      const finalName = newFileName || currentItem.file.name

      const res = await api.uploadFile(
        currentItem.file,
        currentItem.path,
        finalName,
        uploadAttributes
      )

      if (res.success) {
        // Determine if we have more files
        if (currentUploadIndex < uploadQueue.length - 1) {
          // Move to next file
          setCurrentUploadIndex((prev) => prev + 1)
        } else {
          // All done
          await loadTabs(false)
          setUploadQueue([])
          setCurrentUploadIndex(0)
        }
      } else {
        alert('Upload failed: ' + res.error)
        // On failure we stop? Or skip? Let's stop for now as per plan logic (user can retry)
        // But generally users might want to continue. Let's stick to "stop and show error" for minimal risk.
      }
    } catch (err) {
      console.error('Upload Error:', err)
      alert('Upload failed')
    }
  }

  // Helper to cancel the entire batch
  const handleCancelUpload = (): void => {
    setUploadQueue([])
    setCurrentUploadIndex(0)
    setPdfAnalysis(null)
  }

  // Skip current file
  const handleSkip = async (): Promise<void> => {
    if (currentUploadIndex < uploadQueue.length - 1) {
      setCurrentUploadIndex((prev) => prev + 1)
    } else {
      // If it's the last one, finish up
      setUploadQueue([])
      setCurrentUploadIndex(0)
      setPdfAnalysis(null)
      await loadTabs(false)
    }
  }

  // Tab File Analysis Effect (PDF & Guitar Pro) - runs when queue changes or index changes
  useEffect(() => {
    const analyzeCurrentFile = async (): Promise<void> => {
      if (uploadQueue.length === 0) {
        setPdfAnalysis(null)
        return
      }

      const currentItem = uploadQueue[currentUploadIndex]
      if (!currentItem) {
        setPdfAnalysis(null)
        return
      }

      const fileName = currentItem.file.name.toLowerCase()
      const isPdf = fileName.endsWith('.pdf')
      const isGp =
        fileName.endsWith('.gp3') ||
        fileName.endsWith('.gp4') ||
        fileName.endsWith('.gp5') ||
        fileName.endsWith('.gpx') ||
        fileName.endsWith('.gp')

      if (isGp) {
        // Guitar Pro analysis - extract exact tuning & capo
        try {
          console.log('[FileBrowser] Analyzing Guitar Pro tab:', currentItem.file.name)
          const { analyzeGpFile } = await import('../utils/guitarProAnalyzer')
          const result = await analyzeGpFile(currentItem.file)
          setPdfAnalysis({
            tuning: result.tuning,
            capo: result.capo,
            tempo: result.tempo,
            previewBase64: null
          })
        } catch (err) {
          console.error('[FileBrowser] Guitar Pro analysis error:', err)
          setPdfAnalysis(null)
        }
        return
      }

      if (!isPdf) {
        setPdfAnalysis(null)
        return
      }

      // Try Electron API first (for desktop), then fall back to browser analysis
      if (currentItem.path && api.analyzePdf) {
        // Electron path - use IPC
        try {
          console.log('[FileBrowser] Analyzing PDF via Electron:', currentItem.path)
          const result = await api.analyzePdf(currentItem.path)
          if (result.success && result.data) {
            setPdfAnalysis(result.data)
          } else {
            setPdfAnalysis(null)
          }
        } catch (err) {
          console.error('[FileBrowser] Electron PDF Analysis error:', err)
          setPdfAnalysis(null)
        }
      } else {
        // Browser fallback - use File object directly
        try {
          console.log('[FileBrowser] Analyzing PDF in browser:', currentItem.file.name)
          const { analyzePdfInBrowser } = await import('../utils/browserPdfAnalyzer')
          const result = await analyzePdfInBrowser(currentItem.file)
          setPdfAnalysis(result)
        } catch (err) {
          console.error('[FileBrowser] Browser PDF Analysis error:', err)
          setPdfAnalysis(null)
        }
      }
    }

    analyzeCurrentFile()
  }, [uploadQueue, currentUploadIndex])

  // Confirm Edit
  const handleConfirmEdit = async (
    attributes: ITabAttributes,
    newFileName?: string
  ): Promise<void> => {
    if (!editTab) return

    try {
      // 1. If name changed, rename file first
      if (newFileName && newFileName !== editTab.name) {
        const renameRes = await api.renameFile(editTab.id, newFileName)
        if (!renameRes.success) {
          alert('Rename failed: ' + renameRes.error)
          return
        }
      }

      // 2. Update attributes
      const res = await api.updateAttributes(editTab.id, attributes)
      if (res.success) {
        await loadTabs(false)
      } else {
        alert('Update failed: ' + res.error)
      }
    } catch (err) {
      console.error(err)
      alert('Update failed')
    } finally {
      setEditTab(null)
    }
  }

  // Trigger Delete Logic
  const handleDeleteClick = (e: React.MouseEvent | undefined, tab: IGuitarTab): void => {
    e?.stopPropagation()
    setDeleteTab(tab)
  }

  // Confirm Delete
  const handleConfirmDelete = async (): Promise<void> => {
    if (!deleteTab) return

    const idToDelete = deleteTab.id

    try {
      const res = await api.deleteFile(idToDelete)
      if (res.success) {
        // Optimistic update: Remove immediately from UI
        setTabs((prev) => prev.filter((t) => t.id !== idToDelete))

        // We do NOT reload here to prevent the backend (which might be slow to update)
        // from overwriting our optimistic removal. Next manual refresh will sync.
      } else {
        alert('Delete failed: ' + res.error)
      }
    } catch (err) {
      console.error(err)
      alert('Delete failed')
    } finally {
      setDeleteTab(null)
    }
  }

  const handleTabContextMenu = (e: React.MouseEvent, tab: IGuitarTab): void => {
    e.preventDefault()
    e.stopPropagation()
    setContextMenu({
      tab,
      x: e.clientX,
      y: e.clientY
    })
  }

  const handleQuickUpdateAttributes = async (
    id: string,
    attributes: ITabAttributes
  ): Promise<void> => {
    try {
      setTabs((prev) =>
        prev.map((t) =>
          t.id === id ? { ...t, attributes: { ...t.attributes, ...attributes } } : t
        )
      )
      if (contextMenu && contextMenu.tab.id === id) {
        setContextMenu((prev) =>
          prev
            ? {
                ...prev,
                tab: {
                  ...prev.tab,
                  attributes: { ...prev.tab.attributes, ...attributes }
                }
              }
            : null
        )
      }

      if (attributes.tempo !== undefined) {
        window.dispatchEvent(
          new CustomEvent('guitar-companion:tempo-saved', {
            detail: { tabId: id, tempo: attributes.tempo, attributes }
          })
        )
      }

      const res = await api.updateAttributes(id, attributes)
      if (!res.success) {
        console.error('[FileBrowser] Attribute update failed:', res.error)
        await loadTabs(false)
      }
    } catch (err) {
      console.error('[FileBrowser] Error updating attributes:', err)
      await loadTabs(false)
    }
  }

  const longPressTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const touchStartPosRef = React.useRef<{ x: number; y: number } | null>(null)
  const isLongPressActiveRef = React.useRef(false)

  const handleTouchStart = (e: React.TouchEvent, tab: IGuitarTab): void => {
    if (openingTabId) return
    const touch = e.touches[0]
    touchStartPosRef.current = { x: touch.clientX, y: touch.clientY }
    isLongPressActiveRef.current = false

    if (longPressTimeoutRef.current) {
      clearTimeout(longPressTimeoutRef.current)
    }

    longPressTimeoutRef.current = setTimeout(() => {
      isLongPressActiveRef.current = true
      try {
        if (navigator.vibrate) {
          navigator.vibrate(40)
        }
      } catch {
        // Ignore vibration failure
      }
      setContextMenu({
        tab,
        x: touch.clientX,
        y: touch.clientY
      })
    }, 500)
  }

  const handleTouchMove = (e: React.TouchEvent): void => {
    if (!touchStartPosRef.current || !longPressTimeoutRef.current) return
    const touch = e.touches[0]
    const dx = Math.abs(touch.clientX - touchStartPosRef.current.x)
    const dy = Math.abs(touch.clientY - touchStartPosRef.current.y)
    if (dx > 10 || dy > 10) {
      clearTimeout(longPressTimeoutRef.current)
      longPressTimeoutRef.current = null
    }
  }

  const handleTouchEnd = (e: React.TouchEvent): void => {
    // Lifting the finger after a long press would otherwise click the menu's backdrop shut
    if (e.type === 'touchend' && isLongPressActiveRef.current && e.cancelable) {
      e.preventDefault()
      isLongPressActiveRef.current = false
    }
    if (longPressTimeoutRef.current) {
      clearTimeout(longPressTimeoutRef.current)
      longPressTimeoutRef.current = null
    }
  }

  const handleOpen = async (tab: IGuitarTab): Promise<void> => {
    if (openingTabId) return
    setOpeningTabId(tab.id)
    try {
      const opened = openTabFile(tab)
      playSaved.current = opened.saved
      opened.saved.then(() => loadTabs(false))
      const result = await opened.file

      // Stop metronome when opening a tab viewer
      useMetronomeStore.getState().stop()

      // If we got PDF data back, show the in-app viewer
      if (result?.data && result?.mimeType === 'application/pdf') {
        let url = result.data
        // Electron returns base64 — convert to blob URL
        if (!url.startsWith('blob:')) {
          const binary = atob(url)
          const bytes = new Uint8Array(binary.length)
          for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i)
          }
          const blob = new Blob([bytes], { type: 'application/pdf' })
          url = URL.createObjectURL(blob)
        }
        setPdfViewerTab(opened.tab)
        setPdfViewerUrl(url)
        setPdfViewerName(tab.attributes?.displayName || tab.name)
      } else if (
        result?.data &&
        (result?.mimeType === 'application/x-guitar-pro' || getFileType(tab.name) === 'gp')
      ) {
        setGpViewerTab(opened.tab)
        setGpViewerData(result.data)
        setGpViewerName(tab.attributes?.displayName || tab.name)
      } else {
        // Non-viewer file (e.g. TXT opened externally)
        await playSessionService.recordSession({
          fid: tab.id,
          fn: tab.attributes?.displayName || tab.name,
          dur: 1
        })
      }
    } catch (e) {
      console.error(e)
      alert('Failed to open file')
    } finally {
      setOpeningTabId(null)
    }
  }

  const handleClosePdfViewer = async (elapsedSeconds?: number): Promise<void> => {
    useMetronomeStore.getState().stop()
    const activeTab = pdfViewerTab
    releaseBlobUrl(pdfViewerUrl)
    setPdfViewerUrl(null)
    setPdfViewerName('')
    setPdfViewerTab(null)

    if (activeTab && elapsedSeconds && elapsedSeconds > 0) {
      try {
        await playSaved.current // so this save is the later one
        const currentSeconds = activeTab.attributes?.secondsPlayed || 0
        const updatedSeconds = currentSeconds + elapsedSeconds

        console.log(
          `[Playtime Tracker] Tab "${activeTab.name}" played for ${elapsedSeconds}s. Total: ${updatedSeconds}s`
        )

        await api.updateAttributes(activeTab.id, {
          ...activeTab.attributes,
          secondsPlayed: updatedSeconds,
          lastAccessed: new Date().toISOString()
        })

        await playSessionService.recordSession({
          fid: activeTab.id,
          fn: activeTab.attributes?.displayName || activeTab.name,
          dur: elapsedSeconds
        })

        loadTabs(false)
      } catch (err) {
        console.error('[Playtime Tracker] Failed to save playtime in MEGA:', err)
      }
    }
  }

  const handleCloseGpViewer = async (elapsedSeconds?: number): Promise<void> => {
    useMetronomeStore.getState().stop()
    const activeTab = gpViewerTab
    releaseBlobUrl(gpViewerData)
    setGpViewerData(null)
    setGpViewerName('')
    setGpViewerTab(null)

    if (activeTab && elapsedSeconds && elapsedSeconds > 0) {
      try {
        await playSaved.current // so this save is the later one
        const currentSeconds = activeTab.attributes?.secondsPlayed || 0
        const updatedSeconds = currentSeconds + elapsedSeconds

        console.log(
          `[Playtime Tracker] GP Tab "${activeTab.name}" played for ${elapsedSeconds}s. Total: ${updatedSeconds}s`
        )

        await api.updateAttributes(activeTab.id, {
          ...activeTab.attributes,
          secondsPlayed: updatedSeconds,
          lastAccessed: new Date().toISOString()
        })

        await playSessionService.recordSession({
          fid: activeTab.id,
          fn: activeTab.attributes?.displayName || activeTab.name,
          dur: elapsedSeconds
        })

        loadTabs(false)
      } catch (err) {
        console.error('[Playtime Tracker] Failed to save playtime in MEGA:', err)
      }
    }
  }

  const handleDownload = async (
    e: React.MouseEvent | undefined,
    tab: IGuitarTab
  ): Promise<void> => {
    e?.stopPropagation() // Prevent opening
    try {
      const res = await api.downloadFile(tab.id, tab.name)
      if (res.success) {
        // In web, download is handled by browser. In electron, it might show success alert.
        // We can just imply success if no error.
      } else if (!res.canceled) {
        alert('Download failed: ' + (res.error || 'Unknown error'))
      }
    } catch (err) {
      console.error(err)
      alert('Download failed')
    }
  }

  // Trigger Edit Modal
  const handleEditClick = (e: React.MouseEvent | undefined, tab: IGuitarTab): void => {
    e?.stopPropagation()
    setEditTab(tab)
  }

  const handleToggleFavorite = async (
    e: React.MouseEvent | undefined,
    tab: IGuitarTab
  ): Promise<void> => {
    e?.stopPropagation()
    const isFavorite = !tab.attributes?.isFavorite
    const showFavorite = (value: boolean): void =>
      setTabs((prev) =>
        prev.map((t) =>
          t.id === tab.id ? { ...t, attributes: { ...t.attributes, isFavorite: value } } : t
        )
      )

    // Answer the tap right away; put the star back if the save fails
    showFavorite(isFavorite)
    try {
      const res = await api.updateAttributes(tab.id, { ...tab.attributes, isFavorite })
      if (res.success) {
        await loadTabs(false)
      } else {
        showFavorite(!isFavorite)
      }
    } catch (err) {
      console.error(err)
      showFavorite(!isFavorite)
    }
  }

  // Extract unique tunings from current tabs, always ensuring 'Standard' is the first option
  const availableTunings = React.useMemo(() => {
    const tunings = new Set(
      tabs
        .map((t) => {
          const tuning = (t.attributes?.tuning || '').trim()
          if (!tuning) return ''
          if (
            /^standard(?:\s+tuning)?$/i.test(tuning) ||
            /^stamdadd(?:\s+tuning)?$/i.test(tuning)
          ) {
            return 'Standard'
          }
          return tuning
        })
        .filter(Boolean)
    )
    tunings.delete('Standard') // Remove to control precise position
    const sortedOthers = Array.from(tunings).sort()
    return ['Standard', ...sortedOthers] as string[]
  }, [tabs])

  // Extract unique tags from tabs sorted by usage count
  const availableTags = React.useMemo(() => extractAllTags(tabs), [tabs])

  const handleSort = (key: string): void => {
    setSortMode('alpha') // Reset to default mode when using manual column sorting
    setSortConfig((prev) => {
      if (prev.key === key) {
        if (prev.direction === 'asc') return { key, direction: 'desc' }
        if (prev.direction === 'desc') return { key: '', direction: null }
      }
      return { key, direction: 'asc' }
    })
  }

  const filteredAndSortedTabs = React.useMemo(() => {
    const result = tabs.filter((tab) => {
      // Exclude JSON files (like settings.json)
      if (tab.name.toLowerCase().endsWith('.json')) return false

      const title = tab.name.toLowerCase()
      const tuning = (tab.attributes?.tuning || '').toLowerCase()
      const status = tab.attributes?.status || 'None'
      const capo = tab.attributes?.capo

      // 1. Text Search
      if (searchQuery) {
        const query = searchQuery.toLowerCase()
        const displayName = (tab.attributes?.displayName || '').toLowerCase()
        const tabTags = tab.attributes?.tags || []
        const tagMatch = tabTags.some((t: string) => t.toLowerCase().includes(query))
        if (
          !title.includes(query) &&
          !tuning.includes(query) &&
          !displayName.includes(query) &&
          !tagMatch
        )
          return false
      }

      // 2. Capo Filter
      if (capoFilter !== '') {
        if (capo !== Number(capoFilter)) return false
      }

      // 3. Category Filter (Sidebar)
      if (activeCategory === 'favorites' && !tab.attributes?.isFavorite) return false

      if (activeCategory === 'learning') {
        if (status === 'None' || status === 'Learned') return false
      }

      // 4. Multi-select Status Filter
      if (selectedStatuses.length > 0) {
        if (!selectedStatuses.includes(status)) return false
      }

      // 5. Tuning Filter
      if (selectedTuning) {
        const tabTuning = (tab.attributes?.tuning || '').trim()
        const normalizedTabTuning =
          /^standard(?:\s+tuning)?$/i.test(tabTuning) || /^stamdadd(?:\s+tuning)?$/i.test(tabTuning)
            ? 'Standard'
            : tabTuning
        if (normalizedTabTuning !== selectedTuning) return false
      }

      // 6. File Type Filter
      if (fileTypeFilter !== 'all') {
        const type = getFileType(tab.name)
        if (type !== fileTypeFilter) return false
      }

      // 7. Tags Filter (multi-select, tab must have all selected tags)
      if (selectedTags.length > 0) {
        const tabTags = tab.attributes?.tags || []
        const hasAllSelectedTags = selectedTags.every((st) => tabTags.includes(st))
        if (!hasAllSelectedTags) return false
      }

      return true
    })

    // Sorting
    if (sortConfig.key && sortConfig.direction) {
      result.sort((a, b) => {
        let aValue: string | number = ''
        let bValue: string | number = ''

        if (sortConfig.key === 'tuning') {
          aValue = a.attributes?.tuning || ''
          bValue = b.attributes?.tuning || ''
        } else if (sortConfig.key === 'name') {
          aValue = (a.attributes?.displayName || a.name).toLowerCase()
          bValue = (b.attributes?.displayName || b.name).toLowerCase()
        } else if (sortConfig.key === 'capo') {
          aValue = a.attributes?.capo || 0
          bValue = b.attributes?.capo || 0
        } else if (sortConfig.key === 'tempo') {
          aValue = a.attributes?.tempo || 0
          bValue = b.attributes?.tempo || 0
        } else if (sortConfig.key === 'status') {
          aValue = a.attributes?.status || 'None'
          bValue = b.attributes?.status || 'None'
        }

        if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1
        if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1
        return 0
      })
    } else {
      // Advanced Sort Modes
      result.sort((a, b) => {
        if (sortMode === 'created') {
          const dateA = a.attributes?.createdAt || ''
          const dateB = b.attributes?.createdAt || ''
          if (!dateA && !dateB) return a.name.localeCompare(b.name)
          return dateB.localeCompare(dateA) // Newest first
        } else if (sortMode === 'recent') {
          const accessA = a.attributes?.lastAccessed || a.attributes?.createdAt || ''
          const accessB = b.attributes?.lastAccessed || b.attributes?.createdAt || ''
          if (!accessA && !accessB) return a.name.localeCompare(b.name)
          return accessB.localeCompare(accessA) // Newest first
        } else if (sortMode === 'time') {
          const timeA = a.attributes?.secondsPlayed || 0
          const timeB = b.attributes?.secondsPlayed || 0
          if (timeA === timeB) return a.name.localeCompare(b.name)
          return timeB - timeA // Most practiced time first
        } else if (sortMode === 'played') {
          const playedA = a.attributes?.timesPlayed || 0
          const playedB = b.attributes?.timesPlayed || 0
          if (playedA === playedB) return a.name.localeCompare(b.name)
          return playedB - playedA // Most played first
        } else {
          // Alphabetical fallback
          const nameA = a.attributes?.displayName || a.name
          const nameB = b.attributes?.displayName || b.name
          return nameA.localeCompare(nameB)
        }
      })
    }

    return result
  }, [
    tabs,
    searchQuery,
    activeCategory,
    selectedStatuses,
    selectedTags,
    selectedTuning,
    capoFilter,
    sortConfig,
    fileTypeFilter,
    sortMode
  ])

  const filteredTabs = filteredAndSortedTabs

  // Long libraries are rendered as they are scrolled, not all up front
  const [rowLimit, setRowLimit] = useState(PAGE_SIZE)
  const shownTabs = filteredTabs.length > rowLimit ? filteredTabs.slice(0, rowLimit) : filteredTabs
  const hasMoreRows = shownTabs.length < filteredTabs.length
  const moreRowsRef = React.useRef<HTMLDivElement>(null)
  useEffect(() => {
    const sentinel = moreRowsRef.current
    if (!hasMoreRows || !sentinel) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setRowLimit((n) => n + PAGE_SIZE)
      },
      { root: containerRef.current, rootMargin: '1200px 0px' }
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
    // rowLimit: observe again after each batch, in case the sentinel is still in range
  }, [hasMoreRows, rowLimit, loading])

  const listRef = useListFlip(shownTabs.map((t) => t.id))

  const activeFilterCount =
    selectedStatuses.length +
    selectedTags.length +
    (fileTypeFilter !== 'all' ? 1 : 0) +
    (selectedTuning !== '' ? 1 : 0) +
    (capoFilter !== '' ? 1 : 0)

  const clearFilters = (): void => {
    setSelectedStatuses([])
    setSelectedTags([])
    setFileTypeFilter('all')
    setSelectedTuning('')
    setCapoFilter('')
  }

  const [isDragging, setIsDragging] = useState(false)

  // Global Drag and Drop Handlers
  useEffect(() => {
    const handleWindowDragEnter = (e: DragEvent): void => {
      e.preventDefault()
      e.stopPropagation()

      // Disable drag overlay if any modal is open
      if (uploadQueue.length > 0 || editTab || deleteTab) return

      if (e.dataTransfer?.types.includes('Files')) {
        setIsDragging(true)
      }
    }

    const handleWindowDragOver = (e: DragEvent): void => {
      e.preventDefault()
      e.stopPropagation()
    }

    // We handle drop on the window to prevent browser default behavior everywhere
    const handleWindowDrop = (e: DragEvent): void => {
      e.preventDefault()
      e.stopPropagation()
      setIsDragging(false)
    }

    window.addEventListener('dragenter', handleWindowDragEnter)
    window.addEventListener('dragover', handleWindowDragOver)
    window.addEventListener('drop', handleWindowDrop)

    return () => {
      window.removeEventListener('dragenter', handleWindowDragEnter)
      window.removeEventListener('dragover', handleWindowDragOver)
      window.removeEventListener('drop', handleWindowDrop)
    }
  }, [uploadQueue.length, editTab, deleteTab])

  const handleOverlayDragLeave = (e: React.DragEvent): void => {
    e.preventDefault()
    e.stopPropagation()
    // Only close if we are actually leaving the overlay (not entering a child)
    // If relatedTarget is null, we left the window.
    if (!e.relatedTarget || (e.relatedTarget as HTMLElement).nodeName === 'HTML') {
      setIsDragging(false)
    }
  }

  const handleOverlayDrop = (e: React.DragEvent): void => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)

    const files = e.dataTransfer.files
    if (files && files.length > 0) {
      const newQueue: { file: File; path: string }[] = []

      for (let i = 0; i < files.length; i++) {
        const file = files[i]
        const filePath = api.getFilePath(file) || ''
        newQueue.push({ file, path: filePath })
      }

      setUploadQueue(newQueue)
      setCurrentUploadIndex(0)
    }
  }

  // Rows keep one set of handlers for life, which call whatever the latest render defined
  const latestActions = React.useRef<TabRowActions | null>(null)
  useEffect(() => {
    latestActions.current = {
      press: (tab) => {
        if (isLongPressActiveRef.current) {
          isLongPressActiveRef.current = false
          return
        }
        if (!openingTabId) handleOpen(tab)
      },
      contextMenu: handleTabContextMenu,
      touchStart: handleTouchStart,
      touchMove: handleTouchMove,
      touchEnd: handleTouchEnd,
      toggleFavorite: handleToggleFavorite,
      download: handleDownload,
      edit: handleEditClick,
      remove: handleDeleteClick,
      toggleCapo: (capo) => setCapoFilter((prev) => (prev === capo ? '' : capo)),
      toggleTag: (tag) => setSelectedTags((prev) => toggleIn(prev, tag)),
      toggleStatus: (status) => setSelectedStatuses((prev) => toggleIn(prev, status))
    }
  })
  const [rowActions] = useState<TabRowActions>(() => ({
    press: (tab) => latestActions.current?.press(tab),
    contextMenu: (e, tab) => latestActions.current?.contextMenu(e, tab),
    touchStart: (e, tab) => latestActions.current?.touchStart(e, tab),
    touchMove: (e) => latestActions.current?.touchMove(e),
    touchEnd: (e) => latestActions.current?.touchEnd(e),
    toggleFavorite: (e, tab) => latestActions.current?.toggleFavorite(e, tab),
    download: (e, tab) => latestActions.current?.download(e, tab),
    edit: (e, tab) => latestActions.current?.edit(e, tab),
    remove: (e, tab) => latestActions.current?.remove(e, tab),
    toggleCapo: (capo) => latestActions.current?.toggleCapo(capo),
    toggleTag: (tag) => latestActions.current?.toggleTag(tag),
    toggleStatus: (status) => latestActions.current?.toggleStatus(status)
  }))

  if (loading)
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          color: '#aaa',
          gap: 10
        }}
      >
        <StrumLoader label="Loading your library" />
      </div>
    )

  return (
    <div
      style={{
        position: 'relative',
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        overflow: 'hidden'
      }}
    >
      {/* Floating Search Bar (appears when top search bar scrolls out of view) */}
      <div className={`floating-search-container ${showFloatingSearch ? 'visible' : ''}`}>
        <div className="floating-search-bar">
          <Icons.Search
            size={16}
            style={{
              color: '#bb86fc',
              flexShrink: 0
            }}
          />
          <input
            type="text"
            className="floating-search-input"
            placeholder={`Search ${activeCategory === 'favorites' ? 'favorites' : activeCategory === 'learning' ? 'learning' : 'library'}...`}
            value={searchQuery}
            onChange={(e) => onSearch?.(e.target.value)}
          />
          {searchQuery && (
            <button
              onClick={() => onSearch?.('')}
              title="Clear search"
              style={{
                background: 'rgba(255, 255, 255, 0.1)',
                border: 'none',
                borderRadius: '50%',
                color: '#ccc',
                cursor: 'pointer',
                padding: 4,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.15s'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(255, 255, 255, 0.2)'
                e.currentTarget.style.color = '#fff'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)'
                e.currentTarget.style.color = '#ccc'
              }}
            >
              <Icons.X size={13} />
            </button>
          )}
          <span
            style={{
              fontSize: 11,
              color: '#999',
              background: '#1e1e24',
              padding: '3px 8px',
              borderRadius: 6,
              border: '1px solid #333',
              whiteSpace: 'nowrap',
              flexShrink: 0
            }}
          >
            {filteredTabs.length} {filteredTabs.length === 1 ? 'tab' : 'tabs'}
          </span>
        </div>
        <button
          className="floating-scroll-top-btn"
          onClick={scrollToTop}
          title="Scroll to top"
          aria-label="Scroll to top"
        >
          <Icons.ArrowUp size={16} />
        </button>
      </div>

      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="file-browser"
        style={{ padding: '30px', color: '#fff', flex: 1, overflowY: 'auto', position: 'relative' }}
      >
        <div className="browser-header" style={{ marginBottom: 20 }}>
          <div
            className="header-top-row"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 16,
              flexWrap: 'wrap',
              gap: '10px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: '0 0 auto' }}>
              {onOpenSidebar && (
                <button
                  className="mobile-only menu-btn"
                  onClick={onOpenSidebar}
                  aria-label="Open navigation menu"
                >
                  <Icons.Menu size={24} />
                </button>
              )}
              <div>
                <h2
                  className="header-title"
                  style={{ margin: 0, fontSize: 20, fontWeight: 600, whiteSpace: 'nowrap' }}
                >
                  {activeCategory === 'favorites'
                    ? 'Favorites'
                    : activeCategory === 'learning'
                      ? 'Learning List'
                      : 'My Library'}
                </h2>
                <p
                  className="desktop-only"
                  style={{ margin: '3px 0 0', color: '#888', fontSize: 13 }}
                >
                  {filteredTabs.length} {filteredTabs.length === 1 ? 'tab' : 'tabs'}
                </p>
              </div>
            </div>

            <div
              ref={searchBarRef}
              className="search-container"
              style={{
                display: 'flex',
                gap: 10,
                alignItems: 'center',
                flex: '1 1 auto',
                maxWidth: '600px',
                minWidth: '150px'
              }}
            >
              <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
                <Icons.Search
                  size={16}
                  style={{
                    position: 'absolute',
                    left: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: '#aaa'
                  }}
                />
                <input
                  type="text"
                  placeholder={`Search ${activeCategory === 'favorites' ? 'favorites' : activeCategory === 'learning' ? 'learning' : 'library'}...`}
                  value={searchQuery}
                  onChange={(e) => onSearch?.(e.target.value)}
                  className="library-search"
                />
                {searchQuery && (
                  <button
                    onClick={() => onSearch?.('')}
                    style={{
                      position: 'absolute',
                      right: 8,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'transparent',
                      border: 'none',
                      color: '#aaa',
                      cursor: 'pointer',
                      padding: 0,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                    className="clear-search-btn"
                    aria-label="Clear search"
                  >
                    <Icons.X size={14} />
                  </button>
                )}
              </div>
              <button
                type="button"
                className={`icon-btn filter-toggle ${filtersOpen || activeFilterCount > 0 ? 'on' : ''}`}
                onClick={() => setFiltersOpen((open) => !open)}
                aria-expanded={filtersOpen}
                aria-controls="library-filters"
                aria-label={
                  activeFilterCount > 0 ? `Filters, ${activeFilterCount} active` : 'Filters'
                }
              >
                <Icons.Filter size={18} />
                {activeFilterCount > 0 && (
                  <span key={activeFilterCount} className="count-badge">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>

            <div
              className="browser-actions"
              style={{ display: 'flex', gap: 10, alignItems: 'center', flexShrink: 0 }}
            >
              <button
                type="button"
                className={`icon-btn metronome-btn ${isMetronomePlaying ? 'on' : ''}`}
                onClick={() => useMetronomeStore.getState().toggleOpen()}
                title={
                  isMetronomePlaying
                    ? `Metronome playing at ${metronomeBpm} BPM (M)`
                    : 'Open metronome (M)'
                }
                aria-label="Metronome"
              >
                <Icons.Metronome size={18} />
                {isMetronomePlaying && <span className="metronome-active-indicator" />}
              </button>

              <button
                type="button"
                className="icon-btn"
                onClick={handleRefresh}
                title="Refresh list"
                aria-label="Refresh list"
                aria-busy={refreshing}
              >
                <Icons.RefreshCw size={18} className={refreshing ? 'animate-spin' : ''} />
              </button>

              <input
                id="upload-input"
                type="file"
                multiple
                onChange={handleFileSelect}
                style={{ display: 'none' }}
              />
              <label
                htmlFor="upload-input"
                className="btn btn-primary upload-btn"
                aria-label="Upload tab"
              >
                <Icons.Upload size={18} />
                <span className="desktop-only">Upload Tab</span>
              </label>
            </div>
          </div>

          <div id="library-filters" className={`filter-region ${filtersOpen ? 'open' : ''}`}>
            <div
              className="filter-bar"
              style={{
                display: 'flex',
                gap: '10px 14px',
                alignItems: 'center',
                flexWrap: 'wrap',
                padding: '4px 0'
              }}
            >
              {/* Status Dropdown */}
              <div style={{ minWidth: 140, maxWidth: 200, flex: '1 1 auto' }}>
                <DarkMultiSelect
                  closeMenuOnSelect={false}
                  placeholder="Status..."
                  value={selectedStatuses.map((s) => ({ value: s, label: s }))}
                  onChange={(selected) => {
                    setSelectedStatuses(
                      (selected as { value: string; label: string }[]).map((s) => s.value)
                    )
                  }}
                  options={[
                    { value: 'To Learn', label: 'To Learn' },
                    { value: 'Learning', label: 'Learning' },
                    { value: 'Learned', label: 'Learned' },
                    { value: 'None', label: 'None' }
                  ]}
                  styles={getDarkSelectStyles({
                    compact: true,
                    accentColor: '#bb86fc'
                  })}
                />
              </div>

              {/* Tags Dropdown */}
              {availableTags.length > 0 && (
                <div style={{ minWidth: 150, maxWidth: 240, flex: '1 1 auto' }}>
                  <DarkMultiSelect
                    closeMenuOnSelect={false}
                    placeholder="Tags..."
                    value={selectedTags.map((tagName) => {
                      const info = availableTags.find((t) => t.name === tagName)
                      return {
                        value: tagName,
                        label: tagName,
                        color: info?.color,
                        count: info?.count
                      }
                    })}
                    onChange={(selected) => {
                      setSelectedTags(
                        (selected as { value: string; label: string }[]).map((t) => t.value)
                      )
                    }}
                    options={availableTags.map((t) => ({
                      value: t.name,
                      label: t.name,
                      count: t.count,
                      color: t.color
                    }))}
                    formatOptionLabel={(option) => {
                      const opt = option as {
                        value: string
                        label: string
                        count?: number
                        color?: string
                      }
                      const optColor = getTagColor(opt.label, opt.color)
                      return (
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            width: '100%'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span
                              style={{
                                width: 7,
                                height: 7,
                                borderRadius: '50%',
                                backgroundColor: optColor.color,
                                display: 'inline-block'
                              }}
                            />
                            <span>{opt.label}</span>
                          </div>
                          {opt.count !== undefined && (
                            <span style={{ fontSize: 10, color: '#888' }}>({opt.count})</span>
                          )}
                        </div>
                      )
                    }}
                    styles={getDarkSelectStyles({
                      compact: true,
                      accentColor: '#bb86fc'
                    })}
                  />
                </div>
              )}

              {/* Tuning Dropdown */}
              {availableTunings.length > 0 && (
                <div style={{ minWidth: 130, maxWidth: 170, flex: '0 1 auto' }}>
                  <DarkSelect
                    isClearable={false}
                    placeholder="Tuning..."
                    value={
                      selectedTuning
                        ? { value: selectedTuning, label: selectedTuning }
                        : { value: '', label: 'All Tunings' }
                    }
                    onChange={(selected) => {
                      const val = (selected as { value: string; label: string })?.value || ''
                      setSelectedTuning(val)
                    }}
                    options={[
                      { value: '', label: 'All Tunings' },
                      ...availableTunings.map((t) => ({ value: t, label: t }))
                    ]}
                    styles={getDarkSelectStyles({
                      compact: true,
                      accentColor: '#03dac6'
                    })}
                  />
                </div>
              )}

              {/* File Type Dropdown */}
              {availableFileTypes.length > 1 && (
                <div style={{ minWidth: 115, maxWidth: 140, flex: '0 1 auto' }}>
                  <DarkSelect
                    isClearable={false}
                    placeholder="Type..."
                    value={
                      availableFileTypes
                        .map((t) => ({ value: t.id, label: t.label }))
                        .find((o) => o.value === fileTypeFilter) || {
                        value: 'all',
                        label: 'All Types'
                      }
                    }
                    onChange={(selected) => {
                      const val = (
                        selected as { value: 'all' | 'pdf' | 'gp' | 'txt'; label: string }
                      )?.value
                      if (val) setFileTypeFilter(val)
                    }}
                    options={availableFileTypes.map((t) => ({ value: t.id, label: t.label }))}
                    styles={getDarkSelectStyles({
                      compact: true,
                      accentColor: '#03dac6'
                    })}
                  />
                </div>
              )}

              {/* Sort Dropdown */}
              <div style={{ minWidth: 125, maxWidth: 155, flex: '0 1 auto' }}>
                <DarkSelect
                  isClearable={false}
                  placeholder="Sort by..."
                  value={
                    [
                      { value: 'recent', label: 'Recent' },
                      { value: 'created', label: 'Added' },
                      { value: 'time', label: 'Practice Time' },
                      { value: 'played', label: 'Play Count' },
                      { value: 'alpha', label: 'A-Z' }
                    ].find((o) => o.value === sortMode) || { value: 'recent', label: 'Recent' }
                  }
                  onChange={(selected) => {
                    const val = (
                      selected as {
                        value: 'alpha' | 'created' | 'recent' | 'played' | 'time'
                      }
                    )?.value
                    if (val) {
                      setSortMode(val)
                      setSortConfig({ key: '', direction: null })
                    }
                  }}
                  options={[
                    { value: 'recent', label: 'Recent' },
                    { value: 'created', label: 'Added' },
                    { value: 'time', label: 'Practice Time' },
                    { value: 'played', label: 'Play Count' },
                    { value: 'alpha', label: 'A-Z' }
                  ]}
                  styles={getDarkSelectStyles({
                    compact: true,
                    accentColor: '#bb86fc'
                  })}
                />
              </div>

              {/* Capo Filter Input */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                <span style={{ fontSize: 12, color: '#888' }}>Capo:</span>
                <input
                  type="number"
                  min="0"
                  max="12"
                  placeholder="#"
                  value={capoFilter}
                  onChange={(e) => setCapoFilter(e.target.value)}
                  className="no-spin"
                  style={{
                    width: 32,
                    height: 34,
                    background: '#22222c',
                    border: '1px solid ' + (capoFilter ? '#bb86fc' : 'rgba(255, 255, 255, 0.12)'),
                    borderRadius: 8,
                    color: '#fff',
                    fontSize: 12,
                    textAlign: 'center',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              {/* Reset/Clear All Filters Button */}
              {activeFilterCount > 0 && (
                <button type="button" className="clear-filters-btn" onClick={clearFilters}>
                  <Icons.X size={13} />
                  Clear filters
                </button>
              )}
            </div>
          </div>
        </div>

        {filteredTabs.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '60px 20px',
              color: '#aaa',
              border: '2px dashed #333',
              borderRadius: 12,
              position: 'relative'
            }}
          >
            <Icons.FileText size={48} style={{ opacity: 0.3, marginBottom: 10 }} />
            {tabs.length > 0 && (activeFilterCount > 0 || searchQuery) ? (
              <>
                <p>No tabs match your search and filters.</p>
                <button
                  type="button"
                  className="btn btn-quiet"
                  style={{ marginTop: 16 }}
                  onClick={() => {
                    clearFilters()
                    onSearch?.('')
                  }}
                >
                  Show all tabs
                </button>
              </>
            ) : activeCategory === 'favorites' ? (
              <p>No favorites yet. Tap the star on a tab to keep it here.</p>
            ) : activeCategory === 'learning' ? (
              <p>Nothing on your learning list. Set a tab to To Learn or Learning to add it.</p>
            ) : (
              <p>No tabs yet. Upload a PDF or Guitar Pro file to get started.</p>
            )}
          </div>
        ) : (
          <div
            className="table-container"
            style={{
              border: '1px solid #333',
              borderRadius: 8,
              overflow: 'hidden',
              background: '#1e1e24',
              position: 'relative'
            }}
          >
            <table
              className="library-table"
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                textAlign: 'left',
                tableLayout: 'fixed'
              }}
            >
              <thead className="desktop-only">
                <tr
                  style={{
                    background: '#2b2b36',
                    color: '#bbb',
                    fontSize: 13,
                    textTransform: 'uppercase',
                    letterSpacing: 0.5
                  }}
                >
                  <th
                    onClick={() => handleSort('name')}
                    style={{
                      padding: '12px 16px',
                      fontWeight: 600,
                      width: 'auto',
                      cursor: 'pointer',
                      userSelect: 'none'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      Name{' '}
                      {sortConfig.key === 'name' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                    </div>
                  </th>
                  <th
                    className="desktop-only"
                    onClick={() => handleSort('tuning')}
                    style={{
                      padding: '12px 16px',
                      fontWeight: 600,
                      width: 110,
                      cursor: 'pointer',
                      userSelect: 'none'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      Tuning{' '}
                      {sortConfig.key === 'tuning' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                    </div>
                  </th>
                  <th
                    className="desktop-only"
                    onClick={() => handleSort('status')}
                    style={{
                      padding: '12px 16px',
                      fontWeight: 600,
                      width: 180,
                      cursor: 'pointer',
                      userSelect: 'none'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      Status & Stats{' '}
                      {sortConfig.key === 'status' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                    </div>
                  </th>
                  <th style={{ padding: '12px 16px', width: 120, textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>

              <tbody ref={listRef}>
                {shownTabs.map((tab) => (
                  <TabRow
                    key={tab.id}
                    tab={tab}
                    opening={openingTabId === tab.id}
                    sortMode={sortMode}
                    capoFilter={capoFilter}
                    selectedTags={selectedTags}
                    selectedStatuses={selectedStatuses}
                    actions={rowActions}
                  />
                ))}
              </tbody>
            </table>
            {hasMoreRows && <div ref={moreRowsRef} style={{ height: 1 }} />}
          </div>
        )}

        <Presence>
          {isDragging && (
            <div
              className="drop-overlay"
              onDragLeave={handleOverlayDragLeave}
              onDrop={handleOverlayDrop}
              onDragOver={(e) => {
                e.preventDefault()
                e.stopPropagation()
              }}
              style={{
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: 'rgba(187, 134, 252, 0.15)',
                backdropFilter: 'blur(4px)',
                border: '4px dashed #bb86fc',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 9999,
                color: '#bb86fc',
                flexDirection: 'column',
                gap: 20,
                pointerEvents: 'all'
              }}
            >
              <Icons.Upload size={80} />
              <span
                style={{ fontSize: 28, fontWeight: 600, textShadow: '0 2px 4px rgba(0,0,0,0.3)' }}
              >
                Drop to upload
              </span>
            </div>
          )}
        </Presence>

        <Presence>
          {uploadQueue.length > 0 && uploadQueue[currentUploadIndex] && (
            <UploadModal
              key={`upload-${currentUploadIndex}-${uploadQueue[currentUploadIndex].file.name}`}
              fileName={uploadQueue[currentUploadIndex].file.name}
              onConfirm={handleConfirmUpload}
              onCancel={handleCancelUpload}
              batchProgress={{ current: currentUploadIndex + 1, total: uploadQueue.length }}
              pdfPreview={pdfAnalysis?.previewBase64}
              suggestedAttributes={
                pdfAnalysis
                  ? {
                      tuning: pdfAnalysis.tuning,
                      capo: pdfAnalysis.capo,
                      tempo: pdfAnalysis.tempo
                    }
                  : undefined
              }
              existingFileNames={tabs.map((t) => t.name)}
              existingTags={availableTags}
              onSkip={handleSkip}
            />
          )}
        </Presence>

        <Presence>
          {editTab && (
            <UploadModal
              fileName={editTab.name}
              initialAttributes={editTab.attributes}
              isEditMode={true}
              existingFileNames={tabs.map((t) => t.name)}
              existingTags={availableTags}
              onConfirm={handleConfirmEdit}
              onCancel={() => setEditTab(null)}
            />
          )}
        </Presence>

        <Presence>
          {deleteTab && (
            <ConfirmationModal
              title="Delete Tab"
              message={`Are you sure you want to delete "${deleteTab.name}"? This action cannot be undone.`}
              confirmLabel="Delete"
              isDestructive={true}
              onConfirm={handleConfirmDelete}
              onCancel={() => setDeleteTab(null)}
            />
          )}
        </Presence>

        <Presence>
          {pdfViewerUrl && (
            <Suspense fallback={<ScreenPending />}>
              <PdfViewer
                url={pdfViewerUrl}
                name={pdfViewerName}
                tab={pdfViewerTab}
                initialSecondsPlayed={pdfViewerTab?.attributes?.secondsPlayed || 0}
                onClose={handleClosePdfViewer}
              />
            </Suspense>
          )}
        </Presence>

        <Presence>
          {gpViewerData && (
            <Suspense fallback={<ScreenPending />}>
              <GpViewer
                data={gpViewerData}
                name={gpViewerName}
                tab={gpViewerTab}
                initialSecondsPlayed={gpViewerTab?.attributes?.secondsPlayed || 0}
                onClose={handleCloseGpViewer}
              />
            </Suspense>
          )}
        </Presence>

        <Presence>
          {contextMenu && (
            <TabContextMenu
              targetTab={contextMenu.tab}
              position={{ x: contextMenu.x, y: contextMenu.y }}
              allTags={availableTags}
              onClose={() => setContextMenu(null)}
              onUpdateAttributes={handleQuickUpdateAttributes}
              onToggleFavorite={(tab) => handleToggleFavorite(undefined, tab)}
              onDownload={(tab) => handleDownload(undefined, tab)}
              onEdit={(tab) => handleEditClick(undefined, tab)}
              onDelete={(tab) => handleDeleteClick(undefined, tab)}
            />
          )}
        </Presence>
      </div>
    </div>
  )
}
