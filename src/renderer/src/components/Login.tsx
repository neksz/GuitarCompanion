import React, { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { Icons } from './Icons'
import { Strings } from './PluckedString'
import styles from './Login.module.css'

export const Login: React.FC = () => {
  const { login, error } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mfaCode, setMfaCode] = useState('')
  const [showMfa, setShowMfa] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [keepLoggedIn, setKeepLoggedIn] = useState(true)

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    setIsSubmitting(true)
    console.log('[Login] Submitting with MFA:', showMfa, 'Code length:', mfaCode?.length)
    try {
      await login({ email, password, keepLoggedIn, mfaCode: showMfa ? mfaCode : undefined })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleBack = (): void => {
    setShowMfa(false)
    setMfaCode('')
  }

  // Detect MFA requirement from error message
  useEffect(() => {
    if (error && (error.includes('EMFAREQUIRED') || error.includes('MFA_REQUIRED')) && !showMfa) {
      setShowMfa(true)
      setMfaCode('') // Clear any previous MFA code
    }
  }, [error, showMfa])

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <h1 className={styles.title}>
          <Icons.Music size={28} />
          Guitar Companion
        </h1>
        <p className={styles.subtitle}>Sign in with MEGA to open your tabs.</p>

        <div className={styles.strings}>
          <Strings ringing={isSubmitting} />
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
          {!showMfa ? (
            <>
              <div className={styles.inputGroup}>
                <label className={styles.label} htmlFor="login-email">
                  Email
                </label>
                <input
                  className={styles.input}
                  id="login-email"
                  type="email"
                  name="email"
                  autoComplete="username email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="mega@example.com"
                  required
                />
              </div>

              <div className={styles.inputGroup}>
                <label className={styles.label} htmlFor="login-password">
                  Password
                </label>
                <input
                  className={styles.input}
                  id="login-password"
                  type="password"
                  name="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                />
              </div>

              <div className={styles.remember}>
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={keepLoggedIn}
                    onChange={(e) => setKeepLoggedIn(e.target.checked)}
                  />
                  Save credentials for next time
                </label>
                <p>Leave this off if this is not your device.</p>
              </div>
            </>
          ) : (
            <>
              <div className={styles.inputGroup}>
                <label className={styles.label} htmlFor="login-email">
                  Email
                </label>
                <input
                  className={styles.input}
                  id="login-email"
                  type="email"
                  value={email}
                  disabled
                  style={{ opacity: 0.6, cursor: 'not-allowed' }}
                />
              </div>

              <div className={`${styles.inputGroup} ${styles.codeStep}`}>
                <label className={styles.label} htmlFor="login-code">
                  Two-factor code
                </label>
                <input
                  className={styles.input}
                  id="login-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value)}
                  placeholder="123456"
                  required
                  autoFocus
                  maxLength={6}
                />
              </div>

              <button
                type="button"
                onClick={handleBack}
                className={`btn btn-quiet ${styles.button}`}
                disabled={isSubmitting}
              >
                Back to sign in
              </button>
            </>
          )}

          <button
            type="submit"
            className={`btn btn-primary ${styles.button}`}
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Connecting to MEGA…' : showMfa ? 'Verify code' : 'Sign in'}
          </button>
        </form>

        {error && !error.includes('EMFAREQUIRED') && error !== 'MFA_REQUIRED' && (
          <div className={styles.error} role="alert">
            {error}
          </div>
        )}
      </div>
    </div>
  )
}
