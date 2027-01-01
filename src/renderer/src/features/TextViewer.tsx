import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AArrowDown, AArrowUp, Flame, Maximize2, Minimize2, Moon, Sun, X } from 'lucide-react'
import { decodeText } from '../../../shared/text'
import { stripTabExtension } from '../../../shared/fileType'
import { titleOf } from '../../../shared/tabName'
import { AutoScrollControl } from '../components/AutoScrollControl'
import { Icons } from '../components/Icons'
import { PracticeTimerBadge } from '../components/PracticeTimerBadge'
import { QueueNav } from '../components/QueueNav'
import { updateResume, useSong } from '../services/practiceStore'
import { isTyping, pedalStep, scrollByScreen } from '../utils/pedals'
import { useAutoScroll } from '../utils/useAutoScroll'
import { useMetronomeStore } from '../utils/useMetronomeStore'
import { useIsClosing } from '../utils/usePresence'
import { useWakeLock } from '../utils/useWakeLock'
import { SongPanel, SongPanelButton } from './SongPanel'
import type { TabViewerProps } from './viewerProps'

const THEMES = ['dark', 'default', 'sepia'] as const
type Theme = (typeof THEMES)[number]
const THEME_KEY = 'gc_text_theme'
const SIZE_KEY = 'gc_text_size'
const MIN_SIZE = 9
const MAX_SIZE = 30

export const TextViewer: React.FC<TabViewerProps> = ({
  data,
  name,
  tab,
  resume,
  section,
  onClose
}) => {
  useWakeLock(true)
  const closing = useIsClosing()
  const text = useMemo(() => decodeText(data), [data])
  const bodyRef = useRef<HTMLElement | null>(null)
  const overlayRef = useRef<HTMLDivElement | null>(null)
  const [overlay, setOverlay] = useState<HTMLDivElement | null>(null)
  const [isPanelOpen, setIsPanelOpen] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem(THEME_KEY) as Theme
    return THEMES.includes(saved) ? saved : 'dark'
  })
  const [size, setSize] = useState(() => {
    const saved = Number(localStorage.getItem(SIZE_KEY))
    return saved >= MIN_SIZE && saved <= MAX_SIZE ? saved : window.innerWidth < 600 ? 12 : 15
  })
  const song = useSong(tab.id)
  const scroll = useAutoScroll(bodyRef, tab.id, song?.scrollSpeed)
  const bpm = useMetronomeStore((s) => s.overrideBpm ?? s.bpm)
  const metronomeOn = useMetronomeStore((s) => s.isPlaying)
  const toggleScroll = scroll.toggle

  const readPlace = useCallback((): number => {
    const body = bodyRef.current
    return body ? body.scrollTop / Math.max(1, body.scrollHeight) : 0
  }, [])
  const goTo = useCallback((y: number): void => {
    const body = bodyRef.current
    if (body) body.scrollTop = y * body.scrollHeight
  }, [])

  const changeSize = useCallback(
    (step: number): void => {
      const place = readPlace()
      setSize((s) => {
        const next = Math.min(MAX_SIZE, Math.max(MIN_SIZE, s + step))
        localStorage.setItem(SIZE_KEY, String(next))
        return next
      })
      // The same lines stay in view
      requestAnimationFrame(() => goTo(place))
    },
    [readPlace, goTo]
  )

  const changeTheme = useCallback((next: Theme): void => {
    localStorage.setItem(THEME_KEY, next)
    setTheme(next)
  }, [])

  const [firstPlace] = useState(section ? (section.y ?? 0) : (resume?.scroll ?? 0))
  const placeRef = useRef(firstPlace)
  const fid = tab.id
  useEffect(() => {
    goTo(firstPlace)
    const save = (): void => void updateResume(fid, { scroll: placeRef.current })
    const saveWhenHidden = (): void => {
      if (document.hidden) save()
    }
    document.addEventListener('visibilitychange', saveWhenHidden)
    return () => {
      document.removeEventListener('visibilitychange', saveWhenHidden)
      save()
    }
  }, [fid, firstPlace, goTo])

  useEffect(() => {
    useMetronomeStore.getState().setActiveTab(tab.id, titleOf(tab), tab.attributes)
  }, [tab])
  useEffect(
    () => () => {
      useMetronomeStore.getState().stop()
      useMetronomeStore.getState().setActiveTab(null, null, null)
    },
    []
  )

  const toggleFullscreen = useCallback((): void => {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
    else overlayRef.current?.requestFullscreen?.().catch(() => {})
  }, [])
  useEffect(() => {
    if (localStorage.getItem('guitar_pdf_always_fullscreen') === 'true') toggleFullscreen()
    const update = (): void => setIsFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [toggleFullscreen])

  const handleClose = useCallback((): void => {
    if (closing) return
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
    onClose()
  }, [closing, onClose])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      if (isTyping(e) || e.ctrlKey || e.metaKey || e.altKey) return
      const pedal = pedalStep(e)
      if (pedal || e.key === ' ') {
        e.preventDefault()
        scrollByScreen(bodyRef.current, pedal?.step ?? 1)
        return
      }
      switch (e.key.toLowerCase()) {
        case 'escape':
          if (isPanelOpen) setIsPanelOpen(false)
          else handleClose()
          break
        case 's':
          toggleScroll()
          break
        case 'p':
          setIsPanelOpen((open) => !open)
          break
        case '+':
        case '=':
          changeSize(1)
          break
        case '-':
          changeSize(-1)
          break
        case 'f':
          toggleFullscreen()
          break
        case 'i':
          changeTheme(theme === 'dark' ? 'default' : 'dark')
          break
        case 'home':
          goTo(0)
          break
        case 'end':
          goTo(1)
          break
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    isPanelOpen,
    handleClose,
    toggleScroll,
    changeSize,
    toggleFullscreen,
    changeTheme,
    theme,
    goTo
  ])

  const title = stripTabExtension(name)
  const nextTheme = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length]
  const ThemeIcon = theme === 'dark' ? Moon : theme === 'sepia' ? Flame : Sun

  return (
    <div
      ref={(element) => {
        overlayRef.current = element
        setOverlay(element)
      }}
      className={`pdf-viewer-overlay text-viewer ${theme}`}
      data-closing={closing || undefined}
    >
      <header className="pdf-viewer-header">
        <div className="pdf-header-left">
          <PracticeTimerBadge totalBefore={tab.attributes?.secondsPlayed} />
          <h2 className="pdf-doc-title" title={title}>
            {title}
          </h2>
        </div>
        <div className="pdf-header-right">
          <QueueNav />
          <SongPanelButton open={isPanelOpen} onClick={() => setIsPanelOpen((o) => !o)} />
          <button
            type="button"
            className={`pdf-tool-btn icon-only single-btn desktop-only ${metronomeOn ? 'active' : ''}`}
            onClick={() => useMetronomeStore.getState().toggleOpen()}
            title="Metronome (M)"
            aria-label="Metronome"
          >
            <Icons.Metronome size={16} />
          </button>
          <button
            type="button"
            className="pdf-tool-btn icon-only single-btn desktop-only"
            onClick={toggleFullscreen}
            title="Fullscreen (F)"
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          >
            {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
          <button
            type="button"
            className="pdf-close-btn"
            onClick={handleClose}
            title="Close (Esc)"
            aria-label="Close tab"
          >
            <X size={20} />
          </button>
        </div>
      </header>

      <main
        ref={bodyRef}
        className="text-viewer-body"
        onScroll={() => {
          placeRef.current = readPlace()
        }}
      >
        <pre style={{ fontSize: size }}>{text}</pre>
      </main>

      <footer className="text-viewer-bar">
        <AutoScrollControl scroll={scroll} />
        <div className="pdf-tool-group" role="group" aria-label="Text size">
          <button
            type="button"
            className="pdf-tool-btn icon-only"
            onClick={() => changeSize(-1)}
            disabled={size <= MIN_SIZE}
            aria-label="Smaller text"
          >
            <AArrowDown size={17} />
          </button>
          <button
            type="button"
            className="pdf-tool-btn icon-only"
            onClick={() => changeSize(1)}
            disabled={size >= MAX_SIZE}
            aria-label="Larger text"
          >
            <AArrowUp size={17} />
          </button>
        </div>
        <button
          type="button"
          className="pdf-tool-btn icon-only single-btn"
          onClick={() => changeTheme(nextTheme)}
          title="Change theme"
          aria-label="Change theme"
        >
          <ThemeIcon size={16} />
        </button>
      </footer>

      <SongPanel
        fid={tab.id}
        open={isPanelOpen}
        onClose={() => setIsPanelOpen(false)}
        container={overlay}
        bpm={bpm}
        newSection={{}}
        readPlace={() => ({ y: readPlace() })}
        newSectionLabel="Mark this spot"
        onGoTo={(s) => goTo(s.y ?? 0)}
      />
    </div>
  )
}
