import { useEffect, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import useAuthStore from '../../store/useAuthStore'
import { RESET_SENT_TITLE, resetSentText } from '../../utils/authMessages'
import { choiceButtonStyle, solidButtonStyle, textInputStyle } from '../ui/uiStyles'

// "Forgot your password?": asks for an email address and has the link sent. Once it has been, the answer is the same for every
// address, whether or not it has an account. `onBack` goes back to where the person came from (the sign-in form).
export default function ForgotPasswordForm({ color, initialEmail = '', onBack, backLabel = 'Back to sign in', intro }) {
  const { requestPasswordReset, authLoading, authError, clearAuthError } = useAuthStore(
    useShallow((s) => ({
      requestPasswordReset: s.requestPasswordReset,
      authLoading: s.authLoading,
      authError: s.authError,
      clearAuthError: s.clearAuthError,
    }))
  )
  const [email, setEmail] = useState(initialEmail)
  const [sentTo, setSentTo] = useState(null) // the address the link was asked for, once it has been

  useEffect(() => {
    clearAuthError() // (nothing left over from the sign-in form)
  }, [clearAuthError])

  const send = async (address) => {
    const { ok } = await requestPasswordReset(address)
    if (ok) setSentTo(address.trim())
  }

  if (sentTo) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div role="status" style={{ fontSize: 13, color: color.text, lineHeight: 1.55 }}>
          <strong style={{ display: 'block', marginBottom: 6 }}>{RESET_SENT_TITLE}</strong>
          <span style={{ overflowWrap: 'anywhere' }}>{resetSentText(sentTo)}</span>
        </div>
        {authError && <div role="alert" style={{ fontSize: 12, color: color.danger }}>{authError}</div>}
        <button className="pixel-btn" type="button" onClick={() => send(sentTo)} disabled={authLoading} style={choiceButtonStyle(color, false, '9px 0')}>
          {authLoading ? 'Sending…' : 'Send it again'}
        </button>
        <button className="pixel-btn" type="button" onClick={onBack} style={solidButtonStyle(color)}>
          {backLabel}
        </button>
      </div>
    )
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        send(email)
      }}
      style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
    >
      <p style={{ fontSize: 13, color: color.muted, lineHeight: 1.55, margin: 0 }}>
        {intro ?? "Type the email address you signed up with. We'll send you a link to choose a new password."}
      </p>
      <div>
        <label htmlFor="forgot-email" style={{ fontSize: 12, color: color.muted, display: 'block', marginBottom: 6 }}>
          Email
        </label>
        <input
          id="forgot-email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          style={textInputStyle(color)}
        />
      </div>
      {authError && <div role="alert" style={{ fontSize: 12, color: color.danger }}>{authError}</div>}
      <button className="pixel-btn" type="submit" disabled={authLoading} style={{ ...solidButtonStyle(color, authLoading), marginTop: 4 }}>
        {authLoading ? 'Sending…' : 'Send me a link'}
      </button>
      <button className="pixel-btn" type="button" onClick={onBack} style={choiceButtonStyle(color, false, '9px 0')}>
        {backLabel}
      </button>
    </form>
  )
}
