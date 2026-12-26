import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { radius } from '../../theme'
import { VIEW_PRESETS } from '../../utils/cameraViews'
import { MAX_NAME_LENGTH, MAX_VIEWS, readViews, removeView, saveView, suggestedName, togglePackView, writeViews } from '../../utils/savedViews'
import useIsTouchScreen from '../../hooks/useIsTouchScreen'
import useIsLandscapePhone from '../../hooks/useIsLandscapePhone'
import { PopupHeader } from '../ui/PopupParts'
import { popupCardStyle } from '../ui/uiStyles'

const button = (color, extra) => ({ border: `1px solid ${color.border}`, background: color.bg, color: color.text, borderRadius: radius.sm, cursor: 'pointer', fontSize: 12, fontWeight: 700, padding: '8px 6px', ...extra })

// where the panel opens: under the button, or, on a phone held sideways (no room under it before the settings button), to its left
const UNDER_PANEL = { top: 'calc(100% + 6px)', right: 0, width: 288, maxWidth: 'calc(100vw - 24px)' }
const SIDE_PANEL = { top: 0, right: 'calc(100% + 8px)', width: 270 }
const KEEP_CLEAR_BELOW = 84 // px at the bottom of the screen the panel never covers: the settings button on a phone sits there
const TALLEST = 440
const SHORTEST = 160

// The "Views" button over the 3D view, top right, and the little panel it opens:
//   ready-made angles (Corner, Top, Front, Side, and the room that is selected) the camera glides to,
//   and angles of your own: "Save this angle" keeps where the camera is now under a name, to come back to with one tap.
// The saved angles are kept in this browser for each design (see utils/savedViews.js), never in the plan. The one marked with a star
// is the one the plan pack draws its 3D picture from.
// `cameraRef` is the 3D view's camera (see CameraRig), `house` the box the presets frame, `room` the selected room as
// { name, box, at } or null, and `scope` which design the saved angles belong to.
export default function ViewsControl({ cameraRef, house, room, scope, color }) {
  const [open, setOpen] = useState(false)
  const [views, setViews] = useState(() => readViews(scope))
  const [name, setName] = useState('')
  const [notice, setNotice] = useState(null) // a line of words about what just happened, or null
  const [roomBelow, setRoomBelow] = useState(TALLEST) // how tall the panel may be where it stands now (it scrolls beyond that)
  const root = useRef(null)
  const opener = useRef(null)
  const noticeRef = useRef(null)
  const touch = useIsTouchScreen()
  const sideways = useIsLandscapePhone()
  const panelId = useId()
  const nameId = useId()

  // another design is open: its own angles
  useEffect(() => {
    setViews(readViews(scope))
    setNotice(null)
  }, [scope])

  // the panel ends above the settings button (and the bottom of the screen), wherever the Views button has ended up
  useLayoutEffect(() => {
    if (!open) return undefined
    const measure = () => {
      const box = opener.current?.getBoundingClientRect()
      if (box) setRoomBelow(Math.max(SHORTEST, Math.floor(window.innerHeight - (sideways ? box.top : box.bottom + 6) - KEEP_CLEAR_BELOW)))
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [open, sideways])

  // (what was just said stays in view, even when a short screen makes the panel scroll)
  useEffect(() => {
    noticeRef.current?.scrollIntoView?.({ block: 'nearest' })
  }, [notice])

  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      opener.current?.focus()
    }
    const onPointerDown = (event) => {
      if (!root.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [open])

  const keep = (next, said) => {
    setViews(next)
    setNotice(writeViews(scope, next) ? said : `${said} This browser would not keep it, so it lasts only until you close the page.`)
  }
  // on a phone the panel would hide the view it has just moved, so it folds away
  const moved = () => {
    setNotice(null)
    if (touch) setOpen(false)
  }

  const save = () => {
    const current = cameraRef.current?.pose()
    if (!current) return
    const { views: next, outcome, view } = saveView(views, name, current)
    if (outcome === 'full') {
      setNotice(`You can keep ${MAX_VIEWS} angles. Remove one to save another.`)
      return
    }
    setName('')
    keep(next, outcome === 'updated' ? `Moved “${view.name}” to this angle.` : `Saved “${view.name}”.`)
  }

  const full = views.list.length >= MAX_VIEWS

  return (
    <div ref={root} data-roomy style={{ position: 'relative', marginLeft: 'auto', pointerEvents: 'auto' }}>
      <button
        ref={opener}
        type="button"
        className="pixel-btn"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        title="Look at the house from the top, front, side or a corner, or go back to an angle you saved"
        onClick={() => setOpen((o) => !o)}
        style={{ padding: '8px 16px', borderRadius: radius.pill, cursor: 'pointer', fontSize: 12, fontWeight: 700, background: open ? color.brand : color.bg, border: `1.5px solid ${open ? color.brand : color.text}`, color: open ? color.onBrand : color.text }}
      >
        🎥 Views
      </button>

      {open && (
        <div
          id={panelId}
          role="group"
          aria-label="Camera views"
          className="pixel-shadow"
          style={{ position: 'absolute', ...(sideways ? SIDE_PANEL : UNDER_PANEL), maxHeight: Math.min(TALLEST, roomBelow), overflowY: 'auto', boxSizing: 'border-box', zIndex: 15, ...popupCardStyle(color) }}
        >
          {!sideways && <PopupHeader title="Views" onClose={() => { setOpen(false); opener.current?.focus() }} color={color} />}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
            {VIEW_PRESETS.map(({ key, label, title }) => (
              <button
                key={key}
                type="button"
                className="pixel-btn"
                title={title}
                onClick={() => {
                  cameraRef.current?.goToPreset(key, house)
                  moved()
                }}
                style={button(color)}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="pixel-btn"
            disabled={!room}
            title={room ? `Look at the ${room.name} from above` : 'Click a room in the 3D view first, then come back here to look at it'}
            onClick={() => {
              cameraRef.current?.goToBox(room.box, room.at)
              moved()
            }}
            style={button(color, { width: '100%', marginTop: 6, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', cursor: room ? 'pointer' : 'default', opacity: room ? 1 : 0.6 })}
          >
            {room ? `Look at ${room.name}` : 'Click a room to look at it'}
          </button>

          <div style={{ height: 1, background: color.border, margin: '10px 0' }} />

          <div style={{ fontSize: 12, fontWeight: 700, color: color.text, marginBottom: 6 }}>Your angles</div>
          {views.list.length === 0 ? (
            <p style={{ margin: '0 0 8px', fontSize: 11, lineHeight: 1.45, color: color.muted }}>You have not saved any angles yet.</p>
          ) : (
            <>
              <ul style={{ listStyle: 'none', margin: '0 0 6px', padding: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                {views.list.map((view) => {
                  const starred = views.pack === view.id
                  return (
                    <li key={view.id} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <button
                        type="button"
                        className="pixel-btn"
                        title={`Go to “${view.name}”`}
                        onClick={() => {
                          cameraRef.current?.goTo(view)
                          moved()
                        }}
                        style={button(color, { flex: 1, minWidth: 0, textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' })}
                      >
                        {view.name}
                      </button>
                      <button
                        type="button"
                        className="pixel-btn"
                        aria-pressed={starred}
                        aria-label={`Use “${view.name}” for the 3D picture in the plan pack`}
                        title={starred ? 'The plan pack draws its 3D picture from this angle. Tap to stop.' : 'Use this angle for the 3D picture in the plan pack'}
                        onClick={() => keep(togglePackView(views, view.id), starred ? 'The plan pack will use the view on screen.' : `The plan pack will draw its 3D picture from “${view.name}”.`)}
                        style={button(color, { padding: '8px 9px', color: starred ? color.brand : color.muted, borderColor: starred ? color.brand : color.border, background: starred ? color.brandTint : color.bg })}
                      >
                        {starred ? '★' : '☆'}
                      </button>
                      <button
                        type="button"
                        className="pixel-btn"
                        aria-label={`Remove the angle “${view.name}”`}
                        title="Remove this angle"
                        onClick={() => keep(removeView(views, view.id), `Removed “${view.name}”.`)}
                        style={button(color, { padding: '8px 10px', color: color.muted })}
                      >
                        ×
                      </button>
                    </li>
                  )
                })}
              </ul>
              <p style={{ margin: '0 0 8px', fontSize: 11, lineHeight: 1.45, color: color.muted }}>The star picks the angle the plan pack draws its 3D picture from.</p>
            </>
          )}

          <div style={{ height: 1, background: color.border, margin: '8px 0 10px' }} />

          <label htmlFor={nameId} style={{ display: 'block', fontSize: 11, color: color.muted, marginBottom: 4 }}>
            Move the view where you like it, then save it
          </label>
          <div style={{ display: 'flex', gap: 6 }}>
            <input
              id={nameId}
              value={name}
              maxLength={MAX_NAME_LENGTH}
              placeholder={suggestedName(views.list)}
              autoComplete="off"
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') save()
              }}
              style={{ flex: 1, minWidth: 0, boxSizing: 'border-box', padding: '6px 8px', fontSize: 12, border: `1px solid ${color.borderInput}`, borderRadius: radius.sm, background: color.surface, color: color.text }}
            />
            <button type="button" className="pixel-btn" onClick={save} style={button(color, { background: color.brand, borderColor: color.brand, color: color.onBrand, whiteSpace: 'nowrap' })}>
              Save angle
            </button>
          </div>
          {(notice || full) && (
            <p ref={noticeRef} role="status" style={{ margin: '8px 0 0', fontSize: 11, lineHeight: 1.45, color: color.text }}>
              {notice ?? `You can keep ${MAX_VIEWS} angles. Remove one to save another.`}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
