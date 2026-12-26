import { useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import useAuthStore from '../../store/useAuthStore'
import useHouseStore from '../../store/useHouseStore'
import { getColors } from '../../theme'
import { LINK_PROBLEM_MESSAGE } from '../../utils/authLink'
import { choiceButtonStyle, solidButtonStyle } from '../ui/uiStyles'
import Modal from '../ui/Modal'
import AuthModal from './AuthModal'
import ForgotPasswordForm from './ForgotPasswordForm'
import NewPasswordForm from './NewPasswordForm'

// What opens when an email link brings someone back to the app: the form to choose a new password (the link signed them in), or,
// for a link that has expired or been used, a plain message and a way to ask for another. Shows nothing otherwise, so the editor
// and the sample home open exactly as before.
export default function AuthLinkHandler() {
  const { recovery, user, dismissRecovery: dismiss, linkExpired } = useAuthStore(
    useShallow((s) => ({ recovery: s.recovery, user: s.user, dismissRecovery: s.dismissRecovery, linkExpired: s.linkExpired }))
  )
  const color = getColors(useHouseStore((s) => s.darkMode))
  const [changed, setChanged] = useState(false) // the new password has been saved
  const [signingIn, setSigningIn] = useState(false) // "Sign in instead", from the expired-link message

  const dismissRecovery = () => {
    setChanged(false)
    setSigningIn(false)
    dismiss()
  }

  if (!recovery) return null

  if (recovery === 'set-password') {
    if (!user) return null
    return (
      <Modal title={changed ? 'Password changed' : 'Choose a new password'} onClose={dismissRecovery} color={color}>
        {changed ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p role="status" style={{ fontSize: 13, color: color.text, lineHeight: 1.55, margin: 0, overflowWrap: 'anywhere' }}>
              Your new password is saved, and you are signed in as <strong>{user.email}</strong>.
            </p>
            <button className="pixel-btn" type="button" onClick={dismissRecovery} style={solidButtonStyle(color)}>
              Continue
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p style={{ fontSize: 13, color: color.muted, lineHeight: 1.55, margin: 0, overflowWrap: 'anywhere' }}>
              The link worked. Choose a new password for <strong style={{ color: color.text }}>{user.email}</strong>.
            </p>
            <NewPasswordForm color={color} submitLabel="Save new password" onDone={() => setChanged(true)} onExpired={linkExpired} />
            <button className="pixel-btn" type="button" onClick={dismissRecovery} style={choiceButtonStyle(color, false, '9px 0')}>
              Not now
            </button>
            <p style={{ fontSize: 11, color: color.muted, lineHeight: 1.5, margin: 0 }}>
              You are signed in either way. You can change your password later in Account.
            </p>
          </div>
        )}
      </Modal>
    )
  }

  // 'link-problem'
  if (signingIn) return <AuthModal onClose={dismissRecovery} color={color} />
  return (
    <Modal title="This link doesn't work" onClose={dismissRecovery} color={color}>
      <p style={{ fontSize: 13, color: color.text, lineHeight: 1.55, margin: '0 0 12px' }}>{LINK_PROBLEM_MESSAGE}</p>
      <ForgotPasswordForm
        color={color}
        onBack={() => setSigningIn(true)}
        backLabel="Sign in instead"
        intro="To get a new link, type your email address."
      />
    </Modal>
  )
}
