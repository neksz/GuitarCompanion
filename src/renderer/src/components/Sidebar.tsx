import React from 'react'
import { Music, Star, BookOpen, BarChart3, LogOut } from 'lucide-react'
import { Icons } from './Icons'
import { useAuth } from '../context/AuthContext'
import { SelectionThumb } from './SelectionThumb'
import styles from './Sidebar.module.css'

interface SidebarProps {
  onSearch: (query: string) => void
  activeTab: string
  setActiveTab: (tab: string) => void
  isOpen?: boolean
  onClose?: () => void
  onSettings?: () => void
  onMetronome?: () => void
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  isOpen,
  onClose,
  onSettings,
  onMetronome
}) => {
  const { logout } = useAuth()

  const navItems = [
    { id: 'all', label: 'My Library', icon: Music },
    { id: 'favorites', label: 'Favorites', icon: Star },
    { id: 'learning', label: 'Learning List', icon: BookOpen },
    { id: 'statistics', label: 'Statistics', icon: BarChart3 }
  ]

  return (
    <div className={`${styles.sidebar} ${isOpen ? styles.open : ''}`}>
      <div className={styles.header}>
        <h2 className={styles.appName}>
          <Music color="#bb86fc" /> Companion
        </h2>
        {onClose && (
          <button className={styles.closeButton} onClick={onClose} aria-label="Close sidebar">
            <Icons.X size={24} />
          </button>
        )}
      </div>

      <nav className={`${styles.nav} has-thumb`} aria-label="Main">
        <SelectionThumb value={activeTab} />
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`${styles.navItem} ${activeTab === item.id ? styles.active : ''}`}
            data-active={activeTab === item.id}
            aria-current={activeTab === item.id ? 'page' : undefined}
            onClick={() => setActiveTab(item.id)}
          >
            <item.icon size={18} />
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      <div className={styles.footer}>
        <button
          type="button"
          className={styles.navItem}
          onClick={() => onMetronome && onMetronome()}
          title="Open Metronome (M)"
        >
          <Icons.Metronome size={18} />
          <span>Metronome</span>
        </button>
        <button type="button" className={styles.navItem} onClick={() => onSettings && onSettings()}>
          <Icons.Settings size={18} />
          <span>Settings</span>
        </button>
        <button type="button" className={styles.navItem} onClick={() => logout()}>
          <LogOut size={18} />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  )
}
