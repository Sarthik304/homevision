import { useState } from 'react'
import { radius } from '../../theme'
import { popupCardStyle } from '../ui/uiStyles'
import useTourStore from '../../store/useTourStore'
import InstallApp from '../ui/InstallApp'
import useHelpStore from '../../store/useHelpStore'

// the gestures the plan understands, for a finger and for a mouse; the short line is always in view,
// the rest opens from "More tips" so the plan is not buried under a paragraph
const TIPS_TOUCH = [
  'Pinch to zoom, drag empty space to pan',
  'Drag a room to move it, or its edge handles to resize it',
  'Double-tap empty space to select every room, or double-tap and drag a box over some',
  'Tap a wall, then drag the round handle on one of its doors or windows to slide it along',
  'Tap the # button for a grid: rooms click onto its lines as you drag them, and dashed pink lines show what lines up',
]
const TIPS_MOUSE = [
  'Scroll to zoom, drag empty space to pan',
  'Drag a room to move it, or its edge handles to resize it',
  'Double-click empty space to select every room, or double-click and drag a box over some (Shift-click and shift-drag work too), then drag any of them to move the group',
  'Click any wall (boundary or interior) to select it, then double-click it to type an exact length: its far end moves to match',
  'Drag the round handle on a selected wall’s doors or windows to slide them along it',
  'Interior walls can also be dragged to move, or their round end handles to rotate or stretch',
  'Click the # button for a grid: rooms click onto its lines as you drag them, and dashed pink lines show what lines up',
]

// kept clear of the ⚙ button at the bottom right of a phone (and given the same room on the left, so it stays centred)
const PHONE_CLEARANCE = 'calc(76px + var(--safe-left))'

export default function PlanHint({ color, isMobile, landscapePhone }) {
  const [open, setOpen] = useState(false)
  const line = landscapePhone
    ? 'Pinch to zoom · Drag to pan · Tap ⚙ for room options'
    : isMobile
    ? 'Pinch to zoom · Drag to pan · Tap a room to edit it'
    : 'Scroll to zoom · Drag empty space to pan · Drag a room to move it · Click a wall to select it'
  const tips = isMobile ? TIPS_TOUCH : TIPS_MOUSE

  return (
    <div
      data-roomy // (on a touch screen the button is 44 px high, see index.css)
      style={{
        position: 'absolute',
        bottom: 'calc(12px + var(--safe-bottom))',
        ...(isMobile
          ? { left: PHONE_CLEARANCE, right: 'calc(76px + var(--safe-right))' }
          : { left: '50%', transform: 'translateX(-50%)', maxWidth: 'calc(100% - 24px)' }),
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 4,
        textAlign: 'center',
        fontSize: 12,
        color: color.muted,
        pointerEvents: 'none', // text over the plan never swallows a drag; only the button below takes touches
      }}
    >
      {open && (
        <ul
          aria-label="Tips for the plan"
          style={{ ...popupCardStyle(color), margin: 0, listStyle: 'none', textAlign: 'left', color: color.text, boxSizing: 'border-box', width: 'min(420px, 100%)', maxHeight: landscapePhone ? 'calc(100dvh - 140px)' : 'min(46dvh, 300px)', overflowY: 'auto', pointerEvents: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}
        >
          {tips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      )}
      {open && (
        <button
          className="pixel-btn"
          onClick={() => {
            setOpen(false)
            useTourStore.getState().replay()
          }}
          style={{ pointerEvents: 'auto', minHeight: 24, padding: '0 14px', background: 'transparent', border: 'none', color: color.brand, cursor: 'pointer', fontSize: 12, fontWeight: 600, textDecoration: 'underline' }}
        >
          Show the tour again
        </button>
      )}
      {open && (
        <button
          className="pixel-btn"
          onClick={() => {
            setOpen(false)
            useHelpStore.getState().show()
          }}
          style={{ pointerEvents: 'auto', minHeight: 24, padding: '0 14px', background: 'transparent', border: 'none', color: color.brand, cursor: 'pointer', fontSize: 12, fontWeight: 600, textDecoration: 'underline' }}
        >
          Help: how do I…?
        </button>
      )}
      {open && <InstallApp color={color} style={{ pointerEvents: 'auto', minHeight: 24, padding: '0 14px', background: 'transparent', border: 'none', color: color.brand, cursor: 'pointer', fontSize: 12, fontWeight: 600, textDecoration: 'underline' }} />}
      <div>{line}</div>
      <button
        className="pixel-btn"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        style={{ pointerEvents: 'auto', minHeight: 24, padding: '0 14px', background: 'transparent', border: 'none', borderRadius: radius.pill, color: color.brand, cursor: 'pointer', fontSize: 12, fontWeight: 700, textDecoration: 'underline' }}
      >
        {open ? 'Hide tips' : 'More tips'}
      </button>
    </div>
  )
}
