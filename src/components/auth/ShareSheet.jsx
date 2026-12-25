import { useEffect, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import useAuthStore from '../../store/useAuthStore'
import useDesignsStore from '../../store/useDesignsStore'
import Modal from '../ui/Modal'
import { radius } from '../../theme'
import { shareLinkFor } from '../../utils/shareLink'
import { EXPIRY_CHOICES, expiryFor, expiryText, linkState, opensText, supportsLinkControls } from '../../utils/shareExpiry'
import { qrPng } from '../../utils/qrCode'
import { solidButtonStyle, textInputStyle } from '../ui/uiStyles'
import ShareActions from './ShareActions'

// One place to send a design from: copy the link, WhatsApp, email, or the phone's own share menu, with a short
// message already written. A design that is not shared yet says so and offers to turn sharing on first.
export default function ShareSheet({ designId, onClose, color }) {
  const user = useAuthStore((s) => s.user)
  const { design, setDesignPublic, setShareExpiry, designsError } = useDesignsStore(
    useShallow((s) => ({ design: s.designs.find((d) => d.id === designId), setDesignPublic: s.setDesignPublic, setShareExpiry: s.setShareExpiry, designsError: s.designsError }))
  )
  const [busy, setBusy] = useState(false)
  const [showCode, setShowCode] = useState(false)
  const [code, setCode] = useState(null) // null while it is being drawn, then a picture, or false when no code can hold the link
  const link = design ? shareLinkFor(design.id) : null

  useEffect(() => {
    if (!showCode || !link) return undefined
    let stale = false
    qrPng(link)
      .then((url) => !stale && setCode(url ?? false))
      .catch(() => !stale && setCode(false))
    return () => {
      stale = true
    }
  }, [showCode, link])

  if (!design) return null // (deleted while this was open)

  const setSharing = async (isPublic) => {
    setBusy(true)
    await setDesignPublic(user.id, design.id, isPublic)
    setBusy(false)
  }
  const chooseExpiry = async (key) => {
    if (key === 'current') return // (the end date it already has)
    setBusy(true)
    await setShareExpiry(user.id, design.id, expiryFor(key))
    setBusy(false)
  }
  const state = linkState(design)
  const note = { fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '0 0 8px' }

  const textButton = { background: 'transparent', border: 'none', padding: '8px 0', fontSize: 12, fontWeight: 600, cursor: 'pointer', textDecoration: 'underline' }

  return (
    <Modal title={`Share “${design.name}”`} onClose={onClose} color={color} width={380}>
      {design.is_public ? (
        <>
          <p style={{ fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '0 0 12px' }}>
            Anyone with this link can look around the design and save a copy of their own. They can't change yours.
          </p>

          {state === 'expired' && (
            <p role="alert" style={{ ...note, color: color.danger }}>
              This link has expired, so it shows nothing for now. Choose how long it should work below to switch it back on.
            </p>
          )}

          <ShareActions link={link} name={design.name} color={color} />

          <div style={{ margin: '14px 0 4px' }}>
            {supportsLinkControls(design) ? (
              <>
                <label htmlFor="share-expiry" style={{ fontSize: 12, color: color.muted, display: 'block', marginBottom: 6 }}>
                  Link works for
                </label>
                <select
                  id="share-expiry"
                  value={design.share_expires_at ? 'current' : 'never'}
                  disabled={busy}
                  onChange={(e) => chooseExpiry(e.target.value)}
                  style={{ ...textInputStyle(color), minHeight: 44 }}
                >
                  {design.share_expires_at && <option value="current">{state === 'expired' ? 'Expired' : 'Until the date below'}</option>}
                  {EXPIRY_CHOICES.map((choice) => (
                    <option key={choice.key} value={choice.key}>
                      {choice.days ? `${choice.label} from now` : choice.label}
                    </option>
                  ))}
                </select>
                <p style={{ ...note, margin: '8px 0 2px' }}>{expiryText(design)}</p>
                <p style={{ ...note, margin: 0 }}>{opensText(design)}. Opens are only counted, not named.</p>
              </>
            ) : (
              <p style={{ ...note, margin: 0 }}>
                Setting how long the link works, and counting how often it is opened, need the latest database setup: run supabase/schema.sql again in Supabase.
              </p>
            )}
          </div>

          <button
            className="pixel-btn"
            aria-expanded={showCode}
            onClick={() => setShowCode((shown) => !shown)}
            style={{ ...textButton, color: color.brand, display: 'block', minHeight: 44 }}
          >
            {showCode ? 'Hide the QR code' : 'Show a QR code to scan'}
          </button>
          {showCode && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, margin: '4px 0 8px' }}>
              {code ? (
                <>
                  <img src={code} alt={`QR code for the link to “${design.name}”`} width={176} height={176} style={{ imageRendering: 'pixelated', border: `1px solid ${color.border}`, borderRadius: radius.sm }} />
                  <span style={{ ...note, margin: 0, textAlign: 'center' }}>Point a phone's camera at it to open the design, from a screen or a printout.</span>
                  <a
                    href={code}
                    download="homevision-qr.png"
                    style={{ ...solidButtonStyle(color, false), display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: 44, padding: '0 16px', borderRadius: radius.sm, textDecoration: 'none', fontSize: 13 }}
                  >
                    Download QR code
                  </a>
                </>
              ) : (
                <span style={{ ...note, margin: 0 }}>{code === false ? "Couldn't make a QR code for this link — copy the link instead." : 'Making the QR code…'}</span>
              )}
            </div>
          )}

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
