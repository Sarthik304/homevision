import { useCallback, useEffect, useRef, useState } from 'react'
import { usePicked } from '../../store/usePicked'
import useAuthStore from '../../store/useAuthStore'
import { supabase } from '../../lib/supabaseClient'
import Modal from '../ui/Modal'
import { choiceButtonStyle, solidButtonStyle, textInputStyle } from '../ui/uiStyles'
import { MIN_PASSWORD_LENGTH, PASSWORD_HINT } from '../../utils/passwordRules'
import ForgotPasswordForm from './ForgotPasswordForm'
import PasswordField from './PasswordField'

// `initialMode` is which tab opens first; `onSignedIn` is called once someone is in (signed in, or signed up with no email to confirm)
export default function AuthModal({ onClose, color, initialMode = 'sign-in', onSignedIn }) {
  const { user, signIn, signUp, authLoading, authError, clearAuthError } = useAuthStore(
    usePicked('user', 'signIn', 'signUp', 'authLoading', 'authError', 'clearAuthError')
  )
  const [mode, setMode] = useState(initialMode) // 'sign-in' | 'sign-up' | 'forgot' (asking for a link to choose a new password)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [notice, setNotice] = useState(null)

  // someone is in: say so once, and get out of the way. When they got in through this form, the screen is told (it asks what to do
  // with the plan they have open). When the link in the email was followed in another tab of this browser, that tab is the one
  // that asks, so this one only closes: the same plan is not offered twice.
  const callbacks = useRef({ onSignedIn, onClose })
  callbacks.current = { onSignedIn, onClose }
  const finished = useRef(false)
  const finish = useCallback((announce = true) => {
    if (finished.current) return
    finished.current = true
    if (announce) callbacks.current.onSignedIn?.()
    callbacks.current.onClose()
  }, [])
  const wasSignedOut = useRef(user == null)
  const submitting = useRef(false) // (Supabase reports the sign-in a moment before the form's own answer comes back: that one is not "another tab")
  useEffect(() => {
    if (user && wasSignedOut.current && !submitting.current) finish(false)
  }, [user, finish])

  if (!supabase) {
    return (
      <Modal title="Accounts aren't set up yet" onClose={onClose} color={color}>
        <p style={{ fontSize: 13, color: color.muted, lineHeight: 1.6, margin: 0 }}>
          Create a free project at{' '}
          <a href="https://supabase.com" target="_blank" rel="noreferrer" style={{ color: color.brand }}>
            supabase.com
          </a>
          , run <code>supabase/schema.sql</code> in its SQL editor, then set{' '}
          <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in{' '}
          <code>.env.local</code> and restart the dev server. See the README for details.
        </p>
      </Modal>
    )
  }

  const inputStyle = textInputStyle(color)

  const switchMode = (next) => {
    setMode(next)
    setNotice(null)
    clearAuthError()
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setNotice(null)
    submitting.current = true
    if (mode === 'sign-in') {
      const { ok } = await signIn(email, password)
      if (ok) finish()
      else submitting.current = false
    } else {
      const { ok, needsConfirmation } = await signUp(email, password)
      submitting.current = false
      if (ok && needsConfirmation) {
        setNotice('Check your email and follow the link to confirm your account. Your plan stays safe in this browser meanwhile, and when you are back you can save it to your account.')
      } else if (ok) {
        finish()
      }
    }
  }

  if (mode === 'forgot') {
    return (
      <Modal title="Forgot your password?" onClose={onClose} color={color}>
        <ForgotPasswordForm color={color} initialEmail={email} onBack={() => switchMode('sign-in')} />
      </Modal>
    )
  }

  return (
    <Modal title={mode === 'sign-in' ? 'Sign in' : 'Create account'} onClose={onClose} color={color}>
      <div style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
        {[
          { key: 'sign-in', label: 'Sign in' },
          { key: 'sign-up', label: 'Create account' },
        ].map(({ key, label }) => {
          const active = mode === key
          return (
            <button
              key={key}
              className="pixel-btn"
              onClick={() => switchMode(key)}
              style={{ flex: 1, ...choiceButtonStyle(color, active, '7px 0') }}
            >
              {label}
            </button>
          )
        })}
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="auth-fields">
          <div>
            <label htmlFor="auth-email" style={{ fontSize: 12, color: color.muted, display: 'block', marginBottom: 6 }}>Email</label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={inputStyle}
            />
          </div>
          <PasswordField
            label="Password"
            value={password}
            onChange={setPassword}
            color={color}
            autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
            minLength={mode === 'sign-in' ? undefined : MIN_PASSWORD_LENGTH}
            hint={mode === 'sign-up' ? PASSWORD_HINT : undefined}
            labelAside={
              mode === 'sign-in' && (
                <button
                  type="button"
                  className="pixel-btn"
                  onClick={() => switchMode('forgot')}
                  style={{ background: 'transparent', border: 'none', padding: '2px 0', whiteSpace: 'nowrap', color: color.brand, cursor: 'pointer', fontSize: 12, fontWeight: 600, textDecoration: 'underline' }}
                >
                  Forgot password?
                </button>
              )
            }
          />
        </div>
        {authError && <div style={{ fontSize: 12, color: color.danger }}>{authError}</div>}
        {notice && <div style={{ fontSize: 12, color: color.brand }}>{notice}</div>}

        <button
          className="pixel-btn"
          type="submit"
          disabled={authLoading}
          style={{ ...solidButtonStyle(color, authLoading), marginTop: 4 }}
        >
          {authLoading ? 'Please wait…' : mode === 'sign-in' ? 'Sign in' : 'Create account'}
        </button>
      </form>
    </Modal>
  )
}
