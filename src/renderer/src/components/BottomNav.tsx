import React from 'react'
import { Music, Star, BookOpen, BarChart3 } from 'lucide-react'
import { Icons } from './Icons'
import { SelectionThumb } from './SelectionThumb'
import { useMetronomeStore } from '../utils/useMetronomeStore'

interface BottomNavProps {
  activeTab: string
  setActiveTab: (tab: string) => void
  onMetronome: () => void
}

const ITEMS = [
  { id: 'all', label: 'Library', icon: Music },
  { id: 'favorites', label: 'Favorites', icon: Star },
  { id: 'learning', label: 'Learning', icon: BookOpen },
  { id: 'statistics', label: 'Statistics', icon: BarChart3 }
]

/** Thumb-reach navigation for phones held upright. Hidden everywhere else by CSS. */
export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, setActiveTab, onMetronome }) => {
  const isMetronomePlaying = useMetronomeStore((s) => s.isPlaying)

  return (
    <nav className="bottom-nav has-thumb" aria-label="Main">
      <SelectionThumb value={activeTab} />
      {ITEMS.map((item) => (
        <button
          key={item.id}
          type="button"
          className="bottom-nav-item"
          data-active={activeTab === item.id}
          aria-current={activeTab === item.id ? 'page' : undefined}
          onClick={() => setActiveTab(item.id)}
        >
          <item.icon size={20} />
          <span>{item.label}</span>
        </button>
      ))}
      <button
        type="button"
        className={`bottom-nav-item ${isMetronomePlaying ? 'playing' : ''}`}
        onClick={onMetronome}
      >
        <Icons.Metronome size={20} />
        <span>Metronome</span>
      </button>
    </nav>
  )
}
