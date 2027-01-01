import React from 'react'
import { Music, Star, BookOpen, BarChart3, Wrench } from 'lucide-react'
import { SelectionThumb } from './SelectionThumb'
import { useMetronomeStore } from '../utils/useMetronomeStore'

interface BottomNavProps {
  activeTab: string
  setActiveTab: (tab: string) => void
}

const ITEMS = [
  { id: 'all', label: 'Library', icon: Music },
  { id: 'favorites', label: 'Favorites', icon: Star },
  { id: 'learning', label: 'Learning', icon: BookOpen },
  { id: 'statistics', label: 'Statistics', icon: BarChart3 },
  { id: 'tools', label: 'Tools', icon: Wrench }
]

/** Thumb-reach navigation for phones held upright. Hidden everywhere else by CSS. */
export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, setActiveTab }) => {
  const isMetronomePlaying = useMetronomeStore((s) => s.isPlaying)

  return (
    <nav className="bottom-nav has-thumb" aria-label="Main">
      <SelectionThumb value={activeTab} />
      {ITEMS.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`bottom-nav-item ${item.id === 'tools' && isMetronomePlaying ? 'playing' : ''}`}
          data-active={activeTab === item.id}
          aria-current={activeTab === item.id ? 'page' : undefined}
          onClick={() => setActiveTab(item.id)}
        >
          <item.icon size={20} />
          <span>{item.label}</span>
        </button>
      ))}
    </nav>
  )
}
