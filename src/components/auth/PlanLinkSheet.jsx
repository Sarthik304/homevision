import { useEffect, useState } from 'react'
import useAuthStore from '../../store/useAuthStore'
import useDesignsStore from '../../store/useDesignsStore'
import useHouseStore from '../../store/useHouseStore'
import Modal from '../ui/Modal'
import { radius } from '../../theme'
import { makePlanLink } from '../../utils/planLink'
import { downloadPlanFile } from '../../utils/planFile'
import { textInputStyle } from '../ui/uiStyles'
import ShareActions from './ShareActions'

const DEFAULT_NAME = 'My floor plan'

// Send the plan as it is right now, with no account: the plan travels inside the link (see utils/planLink.js), so there
// is nothing to switch on and nothing to sign in to. An account only comes in for what a link like this cannot do:
// keep the plan, and share it in a way that can be switched off.
export default function PlanLinkSheet({ onClose, onNeedAccount, color }) {
  const user = useAuthStore((s) => s.user)
  const rooms = useHouseStore((s) => s.rooms)
  const unit = useHouseStore((s) => s.unit)
  const north = useHouseStore((s) => s.north)
  const knownName = useDesignsStore((s) => s.activeDesignName ?? s.sharedDesign?.name ?? null)
  const [name, setName] = useState(knownName ?? DEFAULT_NAME)
  const [made, setMade] = useState(null) // null while it is being made, then { url, withoutPictures } | { tooBig } | { failed }
  const shownName = name.trim() || DEFAULT_NAME

  useEffect(() => {
    if (rooms.length === 0) return undefined
    let stale = false
    makePlanLink({ name: shownName, rooms, north }, `${window.location.origin}${window.location.pathname}`)
      .then((result) => !stale && setMade(result ?? { tooBig: true }))
      .catch(() => !stale && setMade({ failed: true }))
    return () => {
      stale = true
    }
  }, [shownName, rooms, north])

  const note = { fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '0 0 12px' }
  const accountButton = (label) => (
    <button
      className="pixel-btn"
      onClick={onNeedAccount}
      style={{ minHeight: 44, width: '100%', padding: '0 12px', borderRadius: radius.sm, border: `1px solid ${color.brand}`, background: color.brandTint, color: color.brand, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
    >
      {label}
    </button>
  )

  const nameField = (
    <div style={{ margin: '4px 0 12px' }}>
      <label htmlFor="plan-link-name" style={{ fontSize: 12, color: color.muted, display: 'block', marginBottom: 6 }}>
        Name shown with the link
      </label>
      <input id="plan-link-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} style={textInputStyle(color)} />
    </div>
  )

  return (
    <Modal title="Share this plan" onClose={onClose} color={color} width={380}>
      {rooms.length === 0 ? (
        <p style={{ ...note, color: color.text }}>There's nothing to share yet — add a room to the plan first.</p>
      ) : (
        <>
          <p style={note}>Anyone with the link can look around your plan in 2D and 3D, no sign-up needed. They can't change yours.</p>

          {made?.url && (
            <>
              <ShareActions link={made.url} name={shownName} color={color} />
              {nameField}
              {made.withoutPictures && <p style={note}>The pictures on your walls are left out: they would make the link too long to send.</p>}
              <p style={note}>
                The link holds the plan as it is now. Changes you make later aren't in it, so make a new link to send them. It can't be switched off once it's out, so send it only to people you trust.
              </p>
            </>
          )}
          {made?.tooBig && <p style={{ ...note, color: color.danger }}>This plan is too big to fit in a link. Download it as a file below and send that instead.</p>}
          {made?.failed && <p style={{ ...note, color: color.danger }}>Couldn't make the link. Close this and try again.</p>}
          {!made && <p style={{ ...note, minHeight: 40 }}>Making your link…</p>}

          <div style={{ margin: '0 0 12px', paddingTop: 12, borderTop: `1px solid ${color.border}` }}>
            <p style={{ ...note, margin: '0 0 8px' }}>
              Or keep the whole plan as a file: a backup, or something to send. Open it again from Open design. It lists every size in metres.
            </p>
            <button
              className="pixel-btn"
              onClick={() => downloadPlanFile({ name: shownName, rooms, unit, north })}
              style={{ minHeight: 44, width: '100%', padding: '0 12px', borderRadius: radius.sm, border: `1px solid ${color.border}`, background: color.bg, color: color.text, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
            >
              Download the plan as a file
            </button>
          </div>

          {user ? (
            <p style={{ ...note, margin: 0 }}>Want a link you can switch off? Save the plan, then use Share in My designs.</p>
          ) : (
            <>
              <p style={note}>{made?.tooBig ? 'A free account can keep it and share it another way.' : 'Want to keep this plan, and choose later who can see it?'}</p>
              {accountButton('Create a free account')}
            </>
          )}
        </>
      )}
    </Modal>
  )
}
