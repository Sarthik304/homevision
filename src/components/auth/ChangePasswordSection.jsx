import { useState } from 'react'
import useAuthStore from '../../store/useAuthStore'
import { radius } from '../../theme'
import NewPasswordForm from './NewPasswordForm'

// "Change password" in Account: a button that opens the same new-password form a reset link uses. The person stays signed in.
export default function ChangePasswordSection({ color }) {
  const [open, setOpen] = useState(false)
  const [changed, setChanged] = useState(false)
  const clearAuthError = useAuthStore((s) => s.clearAuthError)

  return (
    <div>
      <div style={{ fontSize: 11, fontWeight: 700, color: color.muted, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 6 }}>Password</div>
      {changed && (
        <div role="status" style={{ fontSize: 12, color: color.text, marginBottom: 8, lineHeight: 1.5 }}>
          Your password is changed. You are still signed in.
        </div>
      )}
      {open ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <NewPasswordForm
            color={color}
            onDone={() => {
              setOpen(false)
              setChanged(true)
            }}
            onExpired={() => {}}
          />
          <button
            className="pixel-btn"
            type="button"
            onClick={() => {
              clearAuthError()
              setOpen(false)
            }}
            style={{ padding: '8px 0', borderRadius: radius.sm, border: `1px solid ${color.border}`, background: color.bg, color: color.text, cursor: 'pointer', fontSize: 12, fontWeight: 600 }}
          >
            Cancel
          </button>
        </div>
      ) : (
        <button
          className="pixel-btn"
          type="button"
          onClick={() => {
            setChanged(false)
            setOpen(true)
          }}
          style={{ width: '100%', padding: '8px 0', borderRadius: radius.sm, border: `1px solid ${color.border}`, background: color.bg, color: color.text, cursor: 'pointer', fontSize: 12, fontWeight: 600 }}
        >
          Change my password
        </button>
      )}
    </div>
  )
}
