import { useEffect } from 'react'
import { useShallow } from 'zustand/react/shallow'
import useAuthStore from '../../store/useAuthStore'
import useDesignsStore from '../../store/useDesignsStore'
import Modal from '../ui/Modal'
import ChangePasswordSection from './ChangePasswordSection'
import DeleteAccountSection from './DeleteAccountSection'
import DownloadDesignsSection from './DownloadDesignsSection'

// Account: who is signed in, a download of everything saved, a new password, and deleting the account (with its confirmation).
// It is for someone signed in; signed out there is no account, and the editor and the sample home work as they always do.
export default function AccountModal({ onClose, color }) {
  const user = useAuthStore((s) => s.user)
  const { designs, loadingDesigns, designsLoadFailed, fetchDesigns } = useDesignsStore(
    useShallow((s) => ({ designs: s.designs, loadingDesigns: s.loadingDesigns, designsLoadFailed: s.designsLoadFailed, fetchDesigns: s.fetchDesigns }))
  )

  useEffect(() => {
    if (user) fetchDesigns(user.id) // (so the counts below are as they are now)
  }, [user, fetchDesigns])

  if (!user) return null // (signed out, or the account just deleted: nothing to show)

  const countKnown = !loadingDesigns && !designsLoadFailed
  const divider = { borderTop: `1px solid ${color.border}`, paddingTop: 14 }

  return (
    <Modal title="Account" onClose={onClose} color={color} width={440}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: color.muted, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 6 }}>Signed in as</div>
          <div style={{ fontSize: 14, fontWeight: 600, color: color.text, overflowWrap: 'anywhere' }}>{user.email}</div>
        </div>

        <div style={divider}>
          <DownloadDesignsSection user={user} color={color} />
        </div>

        <div style={divider}>
          <ChangePasswordSection color={color} />
        </div>

        <DeleteAccountSection
          savedDesignCount={countKnown ? designs.length : null}
          onDeleted={onClose}
          color={color}
          note="Deleting your account also deletes every design saved to it. Download them first if you want a copy."
        />
      </div>
    </Modal>
  )
}
