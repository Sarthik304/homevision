import { useEffect, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import useAuthStore from '../../store/useAuthStore'
import { checkNewPassword, MIN_PASSWORD_LENGTH, PASSWORD_HINT } from '../../utils/passwordRules'
import { solidButtonStyle } from '../ui/uiStyles'
import PasswordField from './PasswordField'

// Two boxes for a new password (the second, to catch a slip), each with its own "Show". Used after a reset link, and in Account.
// `onDone` is called once the password has been changed; `onExpired` when the sign-in behind the form has run out.
export default function NewPasswordForm({ color, submitLabel = 'Save new password', onDone, onExpired, autoFocus = false }) {
  const { updatePassword, authLoading, authError, clearAuthError } = useAuthStore(
    useShallow((s) => ({
      updatePassword: s.updatePassword,
      authLoading: s.authLoading,
      authError: s.authError,
      clearAuthError: s.clearAuthError,
    }))
  )
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [problem, setProblem] = useState(null) // what is wrong with the two boxes, found before asking the server

  useEffect(() => {
    clearAuthError()
  }, [clearAuthError])

  const submit = async (e) => {
    e.preventDefault()
    const issue = checkNewPassword(password, confirm)
    setProblem(issue)
    if (issue) return
    const { ok, expired } = await updatePassword(password)
    if (ok) {
      setPassword('')
      setConfirm('')
      onDone?.()
    } else if (expired) onExpired?.()
  }

  const shown = problem ?? authError
  return (
    <form onSubmit={submit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <PasswordField label="New password" value={password} onChange={(value) => { setPassword(value); setProblem(null) }} color={color} autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} hint={PASSWORD_HINT} autoFocus={autoFocus} />
      <PasswordField label="Type it again" value={confirm} onChange={(value) => { setConfirm(value); setProblem(null) }} color={color} autoComplete="new-password" />
      {shown && (
        <div role="alert" style={{ fontSize: 12, color: color.danger }}>
          {shown}
        </div>
      )}
      <button className="pixel-btn" type="submit" disabled={authLoading} style={{ ...solidButtonStyle(color, authLoading), marginTop: 4 }}>
        {authLoading ? 'Saving…' : submitLabel}
      </button>
    </form>
  )
}
