import React, { useEffect } from 'react'
import { ArrowLeft, Menu, Wrench } from 'lucide-react'
import { SettingsButton } from '../../components/SettingsButton'
import { useNavigation, type ToolId } from '../../services/navigation'
import { loadGuitar } from '../../services/guitarSound'
import { FREE_TAKES, Takes } from '../Takes'
import { AudioTool } from './AudioTool'
import { CapoTool } from './CapoTool'
import { ChordTool } from './ChordTool'
import { EarTool } from './EarTool'
import { JamTool } from './JamTool'
import { NoteQuiz } from './NoteQuiz'
import { ScaleTool } from './ScaleTool'
import { openTool, toolLabel, TOOLS } from './toolList'

const SCREENS: Record<Exclude<ToolId, 'metronome'>, React.JSX.Element> = {
  chords: <ChordTool />,
  scales: <ScaleTool />,
  capo: <CapoTool />,
  jam: <JamTool />,
  ear: <EarTool />,
  notes: <NoteQuiz />,
  audio: <AudioTool />,
  recorder: <Takes fid={FREE_TAKES} />
}

export const ToolsPage: React.FC<{ onOpenSidebar: () => void; onSettings: () => void }> = ({
  onOpenSidebar,
  onSettings
}) => {
  const tool = useNavigation((s) => s.tool)
  const inner = useNavigation((s) => s.inner)
  const content = tool && SCREENS[tool]
  // Ready before the first chord is tapped
  useEffect(() => void loadGuitar(), [])
  return (
    <div className="tools-page">
      {inner && (
        <header className="tools-header inner">
          <button type="button" className="icon-btn" onClick={inner.back} aria-label="Back">
            <ArrowLeft size={18} />
          </button>
          <h1>{inner.title}</h1>
        </header>
      )}
      <header className="tools-header">
        {content ? (
          <button
            type="button"
            className="icon-btn"
            onClick={() => useNavigation.setState({ tool: null })}
            aria-label="All tools"
          >
            <ArrowLeft size={18} />
          </button>
        ) : (
          <button
            type="button"
            className="mobile-only menu-btn"
            onClick={onOpenSidebar}
            aria-label="Open navigation menu"
          >
            <Menu size={20} />
          </button>
        )}
        <h1>
          {!content && <Wrench size={22} aria-hidden />}
          {tool ? toolLabel(tool) : 'Tools'}
        </h1>
        {!content && <SettingsButton onClick={onSettings} />}
      </header>
      {content ? (
        <div className="tool-body" key={tool}>
          {content}
        </div>
      ) : (
        <div className="tool-grid">
          {TOOLS.map((t) => (
            <button key={t.id} type="button" className="tool-card" onClick={() => openTool(t.id)}>
              <t.icon size={22} />
              <span>
                <strong>{t.label}</strong>
                <small>{t.text}</small>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
