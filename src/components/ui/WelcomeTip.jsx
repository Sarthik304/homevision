import { useState } from 'react'
import useHouseStore from '../../store/useHouseStore'
import { getColors, radius } from '../../theme'

const STORAGE_KEY = 'homevision:welcome-dismissed'

// storage can be blocked (private window, site data off), so every access is guarded and the tip
// simply shows again next visit instead of breaking anything
function wasDismissed() {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

// one-time first-visit tip, floated over the canvas so it never shifts the layout
export default function WelcomeTip() {
  const darkMode = useHouseStore((s) => s.darkMode)
  const color = getColors(darkMode)
  const [visible, setVisible] = useState(() => !wasDismissed())

  if (!visible) return null

  const dismiss = () => {
    setVisible(false)
    try {
      localStorage.setItem(STORAGE_KEY, '1')
    } catch {
      // not persisted — fine
    }
  }

  return (
    <div
      className="pixel-shadow"
      role="note"
      style={{
        position: 'absolute',
        top: 12,
        left: '50%',
        transform: 'translateX(-50%)',
        width: 'min(420px, calc(100% - 32px))',
        background: color.bg,
        border: `1.5px solid ${color.text}`,
        borderRadius: radius.md,
        '--pixel-shadow-color': color.text,
        padding: '12px 14px',
        zIndex: 15,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
      }}
    >
      <div style={{ fontSize: 13, fontWeight: 700, color: color.text }}>Welcome to HomeVision</div>
      <div style={{ fontSize: 12, color: color.muted, lineHeight: 1.5 }}>
        Lay out your rooms in 2D, then switch to 3D. There, double-click a wall to add doors, windows
        or pictures, and double-click the floor to drop in furniture.
      </div>
      <button
        className="pixel-btn"
        onClick={dismiss}
        style={{
          alignSelf: 'flex-end',
          padding: '6px 16px',
          background: color.accent,
          border: `1px solid ${color.onAccent}`,
          borderRadius: radius.pill,
          color: color.onAccent,
          cursor: 'pointer',
          fontSize: 12,
          fontWeight: 700,
        }}
      >
        Got it
      </button>
    </div>
  )
}
