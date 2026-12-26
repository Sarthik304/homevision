import { useEffect, useRef, useState } from 'react'
import { radius } from '../../theme'
import { SCALE } from '../../constants/floorPlan'
import { ARROW, northText, scaleBar } from '../../utils/planKey'
import { choiceButtonStyle, popupCardStyle } from '../ui/uiStyles'
import Tooltip from '../ui/Tooltip'

const BAR_MAX_PX = 110 // the longest the scale bar gets on the screen
const PRESETS = [
  { label: 'Up', degrees: 0 },
  { label: 'Right', degrees: 90 },
  { label: 'Down', degrees: 180 },
  { label: 'Left', degrees: 270 },
]

// the compass as a small picture: a ring, the arrow turned to north, and an upright N just outside the ring on the side north
// is on (faint, with a dashed ring, until north is set)
function CompassIcon({ north, color }) {
  const set = north !== null
  const radians = ((north ?? 0) * Math.PI) / 180
  return (
    <svg width="28" height="28" viewBox="-16 -16 32 32" aria-hidden="true" style={{ opacity: set ? 1 : 0.55 }}>
      <circle r="9" fill="none" stroke={color.muted} strokeWidth="1.2" strokeDasharray={set ? undefined : '2.5 2.5'} />
      <polygon points={ARROW.map(([x, y]) => `${x * 6},${y * 6}`).join(' ')} fill={color.text} transform={`rotate(${north ?? 0})`} />
      <text x={Math.sin(radians) * 12.3} y={-Math.cos(radians) * 12.3 + 0.5} textAnchor="middle" dominantBaseline="middle" fontSize="8" fontWeight="700" fill={color.text}>
        N
      </text>
    </svg>
  )
}

// North and the scale, in the corner of the plan: the scale bar follows the zoom, and the compass button opens a small
// panel to say which way north points (the saved picture and the printed sheet carry both).
export default function PlanKey({ color, unit, zoom, north, onNorth }) {
  const [open, setOpen] = useState(false)
  const toggle = useRef(null)
  const bar = scaleBar(zoom * SCALE, unit, BAR_MAX_PX)

  useEffect(() => {
    if (!open) return undefined
    const onKey = (event) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      toggle.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <div style={{ position: 'absolute', zIndex: 3, top: 12, left: 'calc(12px + var(--safe-left))', maxWidth: 'calc(100% - 100px)' }}>
      <div
        className="pixel-shadow"
        style={{ display: 'flex', alignItems: 'center', gap: 10, background: color.bg, padding: 6, paddingRight: 12, borderRadius: radius.md, border: `1.5px solid ${color.text}`, '--pixel-shadow-color': color.text }}
      >
        <Tooltip text={north === null ? 'Set which way north points' : northText(north)} side="bottom-start" color={color}>
          <button
            ref={toggle}
            className="pixel-btn zoom-btn"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={north === null ? 'Set which way north points' : `North: ${northText(north)}. Change it`}
            style={{ width: 30, height: 30, flexShrink: 0, borderRadius: radius.sm, border: `1px solid ${open ? color.brand : color.border}`, background: open ? color.brandTint : color.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}
          >
            <CompassIcon north={north} color={color} />
          </button>
        </Tooltip>
        {bar && (
          <div role="img" aria-label={`Scale bar: this long is ${bar.label}`} style={{ display: 'flex', flexDirection: 'column', gap: 3, color: color.text }}>
            <span style={{ fontSize: 11, fontWeight: 700, lineHeight: 1 }}>{bar.label}</span>
            <span data-scale-bar style={{ display: 'block', width: bar.px, height: 6, borderLeft: `2px solid ${color.text}`, borderRight: `2px solid ${color.text}`, borderBottom: `2px solid ${color.text}`, boxSizing: 'border-box' }} />
          </div>
        )}
      </div>

      {open && (
        <div
          data-roomy // (44 px controls on a touch screen, see index.css)
          className="pixel-shadow"
          role="group"
          aria-label="Which way is north"
          style={{ ...popupCardStyle(color), position: 'absolute', top: 'calc(100% + 8px)', left: 0, width: 'min(290px, calc(100vw - 24px))', boxSizing: 'border-box', color: color.text, fontSize: 12 }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <strong style={{ fontSize: 13 }}>Which way is north?</strong>
            <button className="pixel-btn" onClick={() => setOpen(false)} style={{ padding: '4px 10px', borderRadius: radius.sm, border: `1px solid ${color.border}`, background: color.bg, color: color.text, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
              Done
            </button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, margin: '2px 0 6px' }}>
            <p role="status" style={{ margin: 0, color: color.muted, lineHeight: 1.4, flex: 1 }}>
              {north === null ? 'Not set yet' : northText(north)}
            </p>
            {north !== null && (
              <button className="pixel-btn" onClick={() => onNorth(null)} style={{ padding: '4px 6px', background: 'transparent', border: 'none', color: color.muted, fontSize: 12, fontWeight: 600, textDecoration: 'underline', cursor: 'pointer' }}>
                Don’t show north
              </button>
            )}
          </div>
          <div role="group" aria-label="North points" style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
            {PRESETS.map(({ label, degrees }) => (
              <button key={label} className="pixel-btn" aria-pressed={north === degrees} onClick={() => onNorth(degrees)} style={{ ...choiceButtonStyle(color, north === degrees, '6px 4px'), flex: 1 }}>
                {label}
              </button>
            ))}
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, color: color.muted }}>
            Angle
            <input
              type="range"
              min={0}
              max={359}
              step={1}
              value={north ?? 0}
              onChange={(event) => onNorth(Number(event.target.value))}
              aria-label="North, degrees clockwise from the top of the plan"
              aria-valuetext={northText(north)}
              style={{ flex: 1, minWidth: 0, margin: 0, accentColor: color.brand }}
            />
          </label>
        </div>
      )}
    </div>
  )
}
