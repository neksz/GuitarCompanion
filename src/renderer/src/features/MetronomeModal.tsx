import React, { useEffect, useState, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, Save, Check, Loader2 } from 'lucide-react'
import { Icons } from '../components/Icons'
import { SelectionThumb } from '../components/SelectionThumb'
import { usePresence } from '../utils/usePresence'
import { useSheetDrag } from '../utils/useSheetDrag'
import { useMetronomeStore } from '../utils/useMetronomeStore'
import { beatLevel } from '../../../shared/metronome'
import { Stepper } from '../components/Stepper'
import { getTempoName, SOUND_OPTIONS, SUBDIVISIONS } from '../utils/metronomeHelpers'

export const MetronomeModal: React.FC = () => {
  const {
    isOpen,
    close,
    isPlaying,
    togglePlay,
    currentBeat,
    beatCount,
    overrideBpm,
    bpm,
    setBpm,
    adjustBpm,
    beatsPerMeasure,
    setBeatsPerMeasure,
    accents,
    cycleBeat,
    subdivision,
    setSubdivision,
    playBars,
    silentBars,
    setSilentBars,
    speedUp,
    setSpeedUp,
    silentNow,
    sound,
    setSound,
    volume,
    setVolume,
    tapTempo,
    playTestClick,
    activeTabId,
    activeTabName,
    activeTabAttributes,
    saveTempoToActiveTab
  } = useMetronomeStore()

  const { mounted, closing } = usePresence(isOpen)
  const dragHandlers = useSheetDrag(close)
  const beatSeconds = 60 / (overrideBpm ?? bpm)

  const [isEditingBpm, setIsEditingBpm] = useState(false)
  const [bpmInputVal, setBpmInputVal] = useState(bpm.toString())
  const [isTapping, setIsTapping] = useState(false)
  const [isSoundCollapsed, setIsSoundCollapsed] = useState(true)
  const [isPracticeCollapsed, setIsPracticeCollapsed] = useState(true)
  const [isSavingTempo, setIsSavingTempo] = useState(false)
  const [saveTempoSuccess, setSaveTempoSuccess] = useState(false)
  const [portalTarget, setPortalTarget] = useState<Element | null>(() =>
    typeof document !== 'undefined' ? document.fullscreenElement || document.body : null
  )
  const tapTimeoutRef = useRef<number | null>(null)

  const handleSaveTempoToTab = async (): Promise<void> => {
    if (isSavingTempo || !activeTabId) return
    setIsSavingTempo(true)
    const success = await saveTempoToActiveTab()
    setIsSavingTempo(false)
    if (success) {
      setSaveTempoSuccess(true)
      setTimeout(() => setSaveTempoSuccess(false), 2200)
    }
  }

  // Listen for fullscreen change so modal portals into the fullscreen container (e.g. PDF viewer)
  useEffect(() => {
    const updateTarget = (): void => {
      setPortalTarget(document.fullscreenElement || document.body)
    }
    updateTarget()
    document.addEventListener('fullscreenchange', updateTarget)
    return () => document.removeEventListener('fullscreenchange', updateTarget)
  }, [isOpen])

  const triggerTap = useCallback((): void => {
    tapTempo()
    setIsTapping(true)
    if (tapTimeoutRef.current !== null) {
      window.clearTimeout(tapTimeoutRef.current)
    }
    tapTimeoutRef.current = window.setTimeout(() => {
      setIsTapping(false)
    }, 180)
  }, [tapTempo])

  // Mouse wheel scroll handler for BPM area
  const handleBpmWheel = (e: React.WheelEvent): void => {
    e.preventDefault()
    // Scroll up (negative deltaY) increases BPM, scroll down decreases BPM
    if (e.deltaY < 0) {
      adjustBpm(1)
    } else if (e.deltaY > 0) {
      adjustBpm(-1)
    }
  }

  // Keyboard shortcut handler for modal
  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (e: KeyboardEvent): void => {
      if (
        document.activeElement?.tagName === 'INPUT' &&
        (document.activeElement as HTMLInputElement).type === 'text'
      ) {
        if (e.key === 'Escape') {
          setIsEditingBpm(false)
          ;(document.activeElement as HTMLElement).blur()
        }
        return
      }

      if (e.code === 'Space') {
        e.preventDefault()
        togglePlay()
      } else if (e.key === 'Escape') {
        e.preventDefault()
        close()
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
        e.preventDefault()
        adjustBpm(e.shiftKey ? 5 : 1)
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
        e.preventDefault()
        adjustBpm(e.shiftKey ? -5 : -1)
      } else if (e.key.toLowerCase() === 't') {
        e.preventDefault()
        triggerTap()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, togglePlay, close, adjustBpm, triggerTap])

  if (!mounted || !portalTarget) return null

  const handleBpmSubmit = (e: React.FormEvent): void => {
    e.preventDefault()
    const parsed = parseInt(bpmInputVal, 10)
    if (!isNaN(parsed)) {
      setBpm(parsed)
    }
    setIsEditingBpm(false)
  }

  return createPortal(
    <div
      className="metronome-modal-overlay"
      data-closing={closing || undefined}
      onClick={close}
      style={{ '--beat': `${beatSeconds}s` } as React.CSSProperties}
    >
      <div
        className="metronome-modal-container compact-layout"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Metronome"
        data-sheet
      >
        <div className="sheet-handle" aria-hidden="true" {...dragHandlers} />
        {/* Header */}
        <div className="metronome-header">
          <div className="metronome-title-wrap">
            <div className={`metronome-icon-badge ${isPlaying ? 'pulse' : ''}`}>
              <Icons.Metronome size={20} color="#bb86fc" />
            </div>
            <div>
              <h2 className="metronome-title">Metronome</h2>
              <span className="metronome-subtitle">
                {isPlaying ? (
                  <span className="metronome-live-status">
                    <span className="live-dot" /> Playing at {overrideBpm ?? bpm} BPM
                  </span>
                ) : (
                  'Ready'
                )}
              </span>
            </div>
          </div>

          <button
            className="metronome-close-btn"
            onClick={close}
            title="Close Metronome (Esc)"
            aria-label="Close"
          >
            <Icons.X size={18} />
          </button>
        </div>

        {/* Row 1: Unified BPM Input + Beat Visualizer Region */}
        <div
          className="metronome-unified-hero-card"
          onWheel={handleBpmWheel}
          title="Hover and scroll mouse wheel to adjust BPM (±1)"
        >
          {/* Left Column: BPM & Slider */}
          <div className="unified-bpm-col">
            <div className="bpm-scroll-hint">Scroll to adjust</div>
            <div className="bpm-stepper">
              <button
                type="button"
                className="icon-btn"
                onClick={() => adjustBpm(-1)}
                aria-label="Slower by 1 BPM"
              >
                <Icons.Minus size={18} />
              </button>
              {isEditingBpm ? (
                <form onSubmit={handleBpmSubmit} className="bpm-edit-form">
                  <input
                    type="number"
                    min={30}
                    max={300}
                    autoFocus
                    className="bpm-number-input inline-input no-spin"
                    value={bpmInputVal}
                    onChange={(e) => setBpmInputVal(e.target.value)}
                    onBlur={handleBpmSubmit}
                  />
                </form>
              ) : (
                <div
                  className="metronome-bpm-value inline-val"
                  onClick={() => {
                    setBpmInputVal(bpm.toString())
                    setIsEditingBpm(true)
                  }}
                  title="Click to type exact BPM or scroll wheel"
                >
                  <span className="bpm-number compact-bpm">{bpm}</span>
                  <span className="bpm-unit">BPM</span>
                </div>
              )}
              <button
                type="button"
                className="icon-btn"
                onClick={() => adjustBpm(1)}
                aria-label="Faster by 1 BPM"
              >
                <Icons.Plus size={18} />
              </button>
            </div>
            <div className="metronome-tempo-name compact-tempo">{getTempoName(bpm)}</div>

            {/* Compact Slider */}
            <input
              type="range"
              min={30}
              max={300}
              value={bpm}
              onChange={(e) => setBpm(Number(e.target.value))}
              className="metronome-range-slider compact-slider"
              aria-label="Tempo BPM Slider"
            />
          </div>

          {/* Center Divider Line */}
          <div className="unified-card-divider" />

          {/* Right Column: Beat Indicator */}
          <div className="unified-visualizer-col">
            <div className="visualizer-header-label">
              <span>{silentNow ? 'Silent bar' : 'Tap a beat to accent it'}</span>
              <span className="beat-progress-text">
                {isPlaying
                  ? `${(currentBeat >= 0 ? currentBeat : 0) + 1} / ${beatsPerMeasure}`
                  : `${beatsPerMeasure} Beats`}
              </span>
            </div>

            <div className="metronome-beat-dots-container compact-dots">
              {Array.from({ length: beatsPerMeasure }).map((_, index) => {
                const isActive = isPlaying && currentBeat === index
                const level = beatLevel(accents, index)

                return (
                  <button
                    type="button"
                    key={index}
                    className={`metronome-beat-dot compact-dot ${
                      level === 'accent' ? 'accent-dot' : ''
                    } ${level === 'mute' ? 'mute-dot' : ''} ${isActive ? 'active-beat' : ''}`}
                    onClick={() => cycleBeat(index)}
                    title="Tap to change: normal, accented, silent"
                    aria-label={`Beat ${index + 1}, ${level === 'mute' ? 'silent' : level === 'accent' ? 'accented' : 'normal'}`}
                  >
                    <span className="beat-dot-number">{index + 1}</span>
                    {isActive && <span className="beat-ripple" />}
                  </button>
                )
              })}
            </div>

            {/* Pendulum: reaches the end of its swing exactly on each beat */}
            <div className="metronome-pendulum-track">
              <div
                className={`metronome-pendulum-arm ${
                  isPlaying ? (beatCount % 2 === 0 ? 'swing-left' : 'swing-right') : ''
                }`}
              >
                <div className={`metronome-pendulum-bob ${isPlaying ? 'swinging' : ''}`} />
              </div>
            </div>
          </div>
        </div>

        {/* Row 2: Full-Width Tap Tempo Button */}
        <button
          type="button"
          className={`metronome-tap-btn full-row-tap ${isTapping ? 'active-tap' : ''}`}
          onPointerDown={triggerTap}
          onClick={(e) => {
            // Keyboard and screen reader activation; pointers already tapped on press
            if (e.detail === 0) triggerTap()
          }}
        >
          <span>
            Tap tempo <kbd className="key-hint">T</kbd>
          </span>
        </button>

        {/* Row 3: Beats / Bar */}
        <div className="metronome-section compact-section beats-bar-card">
          <div className="beats-bar-inner">
            <span className="metronome-section-label">Beats / Bar</span>
            <div className="sig-stepper">
              <button
                className="sig-btn"
                onClick={() => setBeatsPerMeasure(beatsPerMeasure - 1)}
                disabled={beatsPerMeasure <= 1}
                aria-label="Decrease beats per bar"
              >
                <Icons.Minus size={14} />
              </button>
              <span className="sig-value">{beatsPerMeasure}</span>
              <button
                className="sig-btn"
                onClick={() => setBeatsPerMeasure(beatsPerMeasure + 1)}
                disabled={beatsPerMeasure >= 16}
                aria-label="Increase beats per bar"
              >
                <Icons.Plus size={14} />
              </button>
            </div>
          </div>
        </div>

        {/* Practice options (collapsed by default) */}
        <div className="metronome-section compact-section collapsible-section">
          <button
            type="button"
            className="metronome-collapsible-header as-button"
            onClick={() => setIsPracticeCollapsed(!isPracticeCollapsed)}
            aria-expanded={!isPracticeCollapsed}
          >
            <span className="collapsible-title-wrap">
              <span className="metronome-section-label">Practice options</span>
              {isPracticeCollapsed && (
                <span className="collapsible-summary-badge">
                  {[
                    SUBDIVISIONS.find((d) => d.clicks === subdivision)?.label,
                    speedUp.on && `up to ${speedUp.to}`,
                    silentBars > 0 && 'silent bars'
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </span>
              )}
            </span>
            <ChevronDown size={16} className={isPracticeCollapsed ? '' : 'flipped'} />
          </button>
          {!isPracticeCollapsed && (
            <div className="collapsible-body-content">
              <div className="chip-row has-thumb" role="group" aria-label="Clicks per beat">
                <SelectionThumb value={subdivision} />
                {SUBDIVISIONS.map((d) => (
                  <button
                    key={d.clicks}
                    type="button"
                    className={`chip ${subdivision === d.clicks ? 'on' : ''}`}
                    aria-pressed={subdivision === d.clicks}
                    data-active={subdivision === d.clicks}
                    onClick={() => setSubdivision(d.clicks)}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={speedUp.on}
                  onChange={(e) =>
                    setSpeedUp({ on: e.target.checked, to: Math.max(speedUp.to, bpm + 5) })
                  }
                />
                Get faster while playing
              </label>
              {speedUp.on && (
                <>
                  <Stepper
                    label="Faster by"
                    unit=" BPM"
                    value={speedUp.step}
                    min={1}
                    max={30}
                    onChange={(step) => setSpeedUp({ step })}
                  />
                  <Stepper
                    label="After bars"
                    value={speedUp.everyBars}
                    min={1}
                    max={32}
                    onChange={(everyBars) => setSpeedUp({ everyBars })}
                  />
                  <Stepper
                    label="Stop at"
                    unit=" BPM"
                    value={speedUp.to}
                    min={35}
                    max={300}
                    step={5}
                    onChange={(to) => setSpeedUp({ to })}
                  />
                </>
              )}
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={silentBars > 0}
                  onChange={(e) => setSilentBars(playBars, e.target.checked ? 1 : 0)}
                />
                Silent bars, to test your own timing
              </label>
              {silentBars > 0 && (
                <>
                  <Stepper
                    label="Bars with clicks"
                    value={playBars}
                    min={1}
                    max={16}
                    onChange={(bars) => setSilentBars(bars, silentBars)}
                  />
                  <Stepper
                    label="Silent bars"
                    value={silentBars}
                    min={1}
                    max={16}
                    onChange={(bars) => setSilentBars(playBars, bars)}
                  />
                </>
              )}
            </div>
          )}
        </div>

        {/* Row 4: Sound (Collapsed by default) */}
        <div className="metronome-section compact-section collapsible-section">
          <div
            className="metronome-collapsible-header"
            onClick={() => setIsSoundCollapsed(!isSoundCollapsed)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                setIsSoundCollapsed(!isSoundCollapsed)
              }
            }}
          >
            <div className="collapsible-title-wrap">
              <span className="metronome-section-label">Sound</span>
              {isSoundCollapsed && (
                <span className="collapsible-summary-badge">
                  {sound}, {Math.round(volume * 100)}%
                </span>
              )}
            </div>
            <button
              type="button"
              className="collapsible-chevron-btn"
              aria-label={isSoundCollapsed ? 'Expand sound options' : 'Collapse sound options'}
            >
              <ChevronDown size={16} className={isSoundCollapsed ? '' : 'flipped'} />
            </button>
          </div>

          {!isSoundCollapsed && (
            <div className="collapsible-body-content">
              {/* Sound Presets & Audition Button */}
              <div className="metronome-sound-row">
                <div className="metronome-sound-segmented has-thumb">
                  <SelectionThumb value={sound} />
                  {SOUND_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      data-active={sound === opt.id}
                      className={`sound-segmented-btn ${sound === opt.id ? 'active' : ''}`}
                      onClick={() => {
                        setSound(opt.id)
                        playTestClick(true)
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  className="metronome-audition-btn"
                  onClick={() => playTestClick(true)}
                  title="Audition Click Sound"
                >
                  <Icons.PlayCircle size={14} />
                  <span>Test Click</span>
                </button>
              </div>

              {/* Volume Control */}
              <div className="metronome-volume-row">
                <button
                  className="vol-icon-btn"
                  onClick={() => setVolume(volume > 0 ? 0 : 0.8)}
                  title={volume === 0 ? 'Unmute' : 'Mute'}
                >
                  {volume === 0 ? (
                    <Icons.VolumeX size={15} color="#cf6679" />
                  ) : (
                    <Icons.Volume2 size={15} color="#aaa" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="metronome-volume-slider"
                  aria-label="Metronome Volume Slider"
                />
                <span className="vol-percent-text">{Math.round(volume * 100)}%</span>
              </div>
            </div>
          )}
        </div>

        {/* Row 4.5: Tab Tempo Save Bar (Only rendered when viewing a tab) */}
        {activeTabId && (
          <div className="metronome-tab-save-bar">
            <div className="tab-save-info">
              <span className="tab-save-badge">TAB</span>
              <span className="tab-save-name" title={activeTabName || 'Active Tab'}>
                {activeTabName || 'Active Tab'}
              </span>
            </div>
            <button
              type="button"
              className={`metronome-save-tab-btn ${saveTempoSuccess || activeTabAttributes?.tempo === bpm ? 'success' : ''}`}
              onClick={handleSaveTempoToTab}
              disabled={isSavingTempo}
              title={`Save ${bpm} BPM to ${activeTabName || 'tab'} metadata`}
            >
              {isSavingTempo ? (
                <>
                  <Loader2 size={13} className="spin-icon" />
                  <span>Saving...</span>
                </>
              ) : saveTempoSuccess || activeTabAttributes?.tempo === bpm ? (
                <>
                  <Check size={13} />
                  <span>Saved ({bpm} BPM)</span>
                </>
              ) : (
                <>
                  <Save size={13} />
                  <span>Save {bpm} BPM to Tab</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* Row 5: Primary Action Button (Play / Stop) */}
        <div className="metronome-footer-actions">
          <button
            type="button"
            className={`metronome-main-action-btn ${isPlaying ? 'playing' : 'stopped'}`}
            onClick={togglePlay}
          >
            {isPlaying ? (
              <>
                <Icons.Square size={18} />
                <span>Stop</span>
              </>
            ) : (
              <>
                <Icons.Play size={18} />
                <span>Start</span>
              </>
            )}
            <kbd className="action-key-hint key-hint">Space</kbd>
          </button>
        </div>
      </div>
    </div>,
    portalTarget
  )
}
