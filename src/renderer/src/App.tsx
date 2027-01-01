import React, { Suspense, useEffect, useState } from 'react'
import { AuthProvider, useAuth } from './context/AuthContext'
import { Login } from './components/Login'
import { Sidebar } from './components/Sidebar'
import { BottomNav } from './components/BottomNav'
import { Presence } from './components/Presence'
import { ScreenPending, Loader } from './components/Loader'
import { FileBrowser } from './features/FileBrowser'
import { StatisticsPage, ToolsPage } from './features/lazyScreens'
import { SettingsModal } from './features/SettingsModal'
import { BackupModal } from './features/BackupModal'
import { ShortcutsModal } from './features/ShortcutsModal'
import { DialogHost } from './features/DialogHost'
import { MetronomeModal } from './features/MetronomeModal'
import { RoutineBar } from './features/plan/RoutineBar'
import { TabViewerHost } from './features/TabViewerHost'
import { goTo, useNavigation } from './services/navigation'
import { useViewerStore } from './services/viewerStore'
import { useMetronomeStore } from './utils/useMetronomeStore'

import './assets/main.css' // Assume we might want global styles or use inline

const MainLayout: React.FC = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const activeCategory = useNavigation((s) => s.screen)
  const [searchQuery, setSearchQuery] = useState('')
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [dialog, setDialog] = useState<'backup' | 'shortcuts' | null>(null)
  const [settingsVersion, setSettingsVersion] = useState(0)

  // Global key shortcut for metronome (M)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      const activeTag = document.activeElement?.tagName
      if (
        activeTag === 'INPUT' ||
        activeTag === 'TEXTAREA' ||
        document.activeElement?.getAttribute('contenteditable') === 'true'
      ) {
        return
      }

      if (e.key === '?') {
        e.preventDefault()
        setDialog((open) => (open ? null : 'shortcuts'))
        return
      }

      if (e.key.toLowerCase() === 'm' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        // Guitar Pro tabs have a metronome of their own on this key
        if (!isSettingsOpen && useViewerStore.getState().active?.kind !== 'gp') {
          e.preventDefault()
          useMetronomeStore.getState().toggleOpen()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isSettingsOpen])

  return (
    <div
      className="app-container"
      style={{
        display: 'flex',
        height: '100%',
        width: '100%',
        overflow: 'hidden',
        background: '#0f0f13',
        flexDirection: 'row'
      }}
    >
      <Sidebar
        onSearch={setSearchQuery}
        activeTab={activeCategory}
        setActiveTab={(tab) => {
          goTo(tab)
          setIsSidebarOpen(false)
        }}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        onSettings={() => {
          setIsSidebarOpen(false) // Close sidebar on mobile/if needed
          setIsSettingsOpen(true)
        }}
      />
      <main
        style={{
          flex: 1,
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          position: 'relative',
          minWidth: 0
        }}
      >
        {activeCategory === 'statistics' ? (
          <Suspense fallback={<ScreenPending />}>
            <StatisticsPage
              onOpenSidebar={() => setIsSidebarOpen(true)}
              onSettings={() => setIsSettingsOpen(true)}
            />
          </Suspense>
        ) : activeCategory === 'tools' ? (
          <Suspense fallback={<ScreenPending />}>
            <ToolsPage
              onOpenSidebar={() => setIsSidebarOpen(true)}
              onSettings={() => setIsSettingsOpen(true)}
            />
          </Suspense>
        ) : (
          <FileBrowser
            searchQuery={searchQuery}
            activeCategory={activeCategory}
            onOpenSidebar={() => setIsSidebarOpen(true)}
            onSettings={() => setIsSettingsOpen(true)}
            onSearch={setSearchQuery}
            refreshTrigger={settingsVersion}
          />
        )}
      </main>

      <BottomNav activeTab={activeCategory} setActiveTab={goTo} />

      <TabViewerHost />
      <RoutineBar />

      <Presence>
        {isSettingsOpen && (
          <SettingsModal
            onClose={() => setIsSettingsOpen(false)}
            onBackup={() => {
              setIsSettingsOpen(false)
              setDialog('backup')
            }}
            onShortcuts={() => {
              setIsSettingsOpen(false)
              setDialog('shortcuts')
            }}
            onSave={() => {
              setSettingsVersion((v) => v + 1)
            }}
          />
        )}
      </Presence>

      <Presence>{dialog === 'backup' && <BackupModal onClose={() => setDialog(null)} />}</Presence>
      <Presence>
        {dialog === 'shortcuts' && <ShortcutsModal onClose={() => setDialog(null)} />}
      </Presence>

      <MetronomeModal />
      <DialogHost />

      <div
        className={`sidebar-overlay ${isSidebarOpen ? 'visible' : ''}`}
        onClick={() => setIsSidebarOpen(false)}
      />
    </div>
  )
}

const AppContent: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth()

  if (isLoading) {
    return (
      <div
        style={{
          height: '100%',
          background: '#0f0f13',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#fff'
        }}
      >
        <Loader label="Tuning up" />
      </div>
    )
  }

  return isAuthenticated ? <MainLayout /> : <Login />
}

export default function App(): React.ReactElement {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  )
}
