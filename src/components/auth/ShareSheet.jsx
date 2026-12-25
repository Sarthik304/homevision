import { useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import useAuthStore from '../../store/useAuthStore'
import useDesignsStore from '../../store/useDesignsStore'
import Modal from '../ui/Modal'
import { radius } from '../../theme'
import { shareLinkFor } from '../../utils/shareLink'
import { solidButtonStyle } from '../ui/uiStyles'
import ShareActions from './ShareActions'

// One place to send a design from: copy the link, WhatsApp, email, or the phone's own share menu, with a short
// message already written. A design that is not shared yet says so and offers to turn sharing on first.
export default function ShareSheet({ designId, onClose, color }) {
  const user = useAuthStore((s) => s.user)
  const { design, setDesignPublic, designsError } = useDesignsStore(
    useShallow((s) => ({ design: s.designs.find((d) => d.id === designId), setDesignPublic: s.setDesignPublic, designsError: s.designsError }))
  )
  const [busy, setBusy] = useState(false)
  if (!design) return null // (deleted while this was open)

  const link = shareLinkFor(design.id)
  const setSharing = async (isPublic) => {
    setBusy(true)
    await setDesignPublic(user.id, design.id, isPublic)
    setBusy(false)
  }

  const textButton = { background: 'transparent', border: 'none', padding: '8px 0', fontSize: 12, fontWeight: 600, cursor: 'pointer', textDecoration: 'underline' }

  return (
    <Modal title={`Share “${design.name}”`} onClose={onClose} color={color} width={380}>
      {design.is_public ? (
        <>
          <p style={{ fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '0 0 12px' }}>
            Anyone with this link can look around the design and save a copy of their own. They can't change yours.
          </p>

          <ShareActions link={link} name={design.name} color={color} />

          <button className="pixel-btn" onClick={() => setSharing(false)} disabled={busy} style={{ ...textButton, color: color.danger }}>
            {busy ? 'Stopping…' : 'Stop sharing'}
          </button>
        </>
      ) : (
        <>
          <p style={{ fontSize: 13, color: color.text, lineHeight: 1.5, margin: '0 0 6px' }}>This design isn't shared yet.</p>
          <p style={{ fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '0 0 14px' }}>
            Turning sharing on gives you a link. Anyone you send it to can look around the design and save a copy of their own; they can't change yours. You can turn it off again whenever you like.
          </p>
          <button className="pixel-btn" onClick={() => setSharing(true)} disabled={busy} style={{ ...solidButtonStyle(color, busy), width: '100%', minHeight: 44, borderRadius: radius.sm }}>
            {busy ? 'Turning on…' : 'Turn on sharing and get the link'}
          </button>
        </>
      )}

      {designsError && <div style={{ fontSize: 12, color: color.danger, marginTop: 8 }}>{designsError}</div>}
    </Modal>
  )
}
