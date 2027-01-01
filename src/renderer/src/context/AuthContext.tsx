import React, { createContext, useContext, useState, useEffect } from 'react'
import { ILoginCredentials } from '../../../shared/types'
import { api } from '../services/api'
import { practiceStore } from '../services/practiceStore'
import { playSessionService } from '../services/PlaySessionService'

interface AuthContextType {
  isAuthenticated: boolean
  isLoading: boolean
  login: (creds: ILoginCredentials) => Promise<void>
  logout: () => Promise<void>
  error: string | null
}

const AuthContext = createContext<AuthContextType | null>(null)

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const checkAuth = async (): Promise<void> => {
    try {
      const result = await api.checkAuth()
      // Without a connection, the tabs kept on this device are still there to practice with
      const canUseOffline = result === 'offline' && (await api.getFiles()).length > 0
      setIsAuthenticated(result === 'ok' || canUseOffline)
      if (result === 'offline' && !canUseOffline) {
        setError('MEGA could not be reached. Check your connection and reload the app.')
      }
    } catch (e) {
      console.error(e)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    checkAuth()
  }, [])

  const login = async (creds: ILoginCredentials): Promise<void> => {
    setError(null)
    try {
      const res = await api.login(creds)
      if (res.success) {
        setIsAuthenticated(true)
      } else {
        setError(res.error || 'Login failed')
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  const logout = async (): Promise<void> => {
    await Promise.all([practiceStore.flush(), playSessionService.store.flush()])
    await api.logout()
    practiceStore.reset()
    playSessionService.store.reset()
    setIsAuthenticated(false)
  }

  return (
    <AuthContext.Provider value={{ isAuthenticated, isLoading, login, logout, error }}>
      {children}
    </AuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
