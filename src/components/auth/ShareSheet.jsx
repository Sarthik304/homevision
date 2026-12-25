import { useEffect, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import useAuthStore from '../../store/useAuthStore'
import useDesignsStore from '../../store/useDesignsStore'
import Modal from '../ui/Modal'
import { radius } from '../../theme'
import { shareLinkFor } from '../../utils/shareLink'
import { mailtoUrl, shareMessage, whatsappUrl } from '../../utils/shareMessage'
import { solidButtonStyle, textInputStyle } from '../ui/uiStyles'

// One place to send a design from: copy the link, WhatsApp, email, or the phone's own share menu, with a short
// message already written. A design that is not shared yet says so and offers to turn sharing on first.
export default function ShareSheet({ designId, onClose, color }) {
  const user = useAuthStore((s) => s.user)
  const { design, setDesignPublic, designsError } = useDesignsStore(
    useShallow((s) => ({ design: s.designs.find((d) => d.id === designId), setDesignPublic: s.setDesignPublic, designsError: s.designsError }))
  )
  const [notice, setNotice] = useState(null)
  const [busy, setBusy] = useState(false)
  const linkField = useRef(null)
  const noticeTimer = useRef(null)
  useEffect(() => () => clearTimeout(noticeTimer.current), [])

  if (!design) return null // (deleted while this was open)

  const link = shareLinkFor(design.id)
  const canSystemShare = typeof navigator.share === 'function'
  const say = (text) => {
    clearTimeout(noticeTimer.current)
    setNotice(text)
    noticeTimer.current = setTimeout(() => setNotice(null), 3000)
  }

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link)
      say('Link copied')
    } catch {
      linkField.current?.select() // no clipboard here (or it said no): leave the link selected, ready to copy by hand
      say("Couldn't copy by itself — the link is selected, press Ctrl+C (or hold and tap Copy)")
    }
  }

  const shareWithPhone = async () => {
    try {
      await navigator.share({ title: design.name, text: shareMessage(design.name), url: link })
    } catch (error) {
      if (error?.name !== 'AbortError') say("Couldn't open the share menu — copy the link instead") // (closing the menu is not a failure)
    }
  }

  const setSharing = async (isPublic) => {
    setBusy(true)
    await setDesignPublic(user.id, design.id, isPublic)
    setBusy(false)
  }

  const choice = {
    minHeight: 44,
    padding: '0 12px',
    borderRadius: radius.sm,
    border: `1px solid ${color.border}`,
    background: color.surface,
    color: color.text,
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    textDecoration: 'none',
    boxSizing: 'border-box',
  }
  const textButton = { background: 'transparent', border: 'none', padding: '8px 0', fontSize: 12, fontWeight: 600, cursor: 'pointer', textDecoration: 'underline' }

  return (
    <Modal title={`Share “${design.name}”`} onClose={onClose} color={color} width={380}>
      {design.is_public ? (
        <>
          <p style={{ fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '0 0 12px' }}>
            Anyone with this link can look around the design and save a copy of their own. They can't change yours.
          </p>

          <input
            ref={linkField}
            readOnly
            value={link}
            aria-label="Share link"
            onFocus={(e) => e.target.select()}
            style={{ ...textInputStyle(color), marginBottom: 10 }}
          />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button className="pixel-btn" onClick={copyLink} style={{ ...solidButtonStyle(color), minHeight: 44, borderRadius: radius.sm, fontSize: 13 }}>
              Copy link
            </button>
            <a className="pixel-btn" href={whatsappUrl(link, design.name)} target="_blank" rel="noopener noreferrer" style={choice}>
              WhatsApp
            </a>
            <a className="pixel-btn" href={mailtoUrl(link, design.name)} style={choice}>
              Email
            </a>
            {canSystemShare ? (
              <button className="pixel-btn" onClick={shareWithPhone} style={choice}>
                More…
              </button>
            ) : (
              <a className="pixel-btn" href={link} target="_blank" rel="noopener noreferrer" style={choice}>
                Open link
              </a>
            )}
          </div>

          <div role="status" aria-live="polite" style={{ minHeight: 20, margin: '10px 0 0', fontSize: 12, fontWeight: 600, color: color.brand }}>
            {notice}
          </div>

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
