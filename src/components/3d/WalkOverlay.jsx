import { useRef, useState } from 'react'
import { radius } from '../../theme'
import useIsLandscapePhone from '../../hooks/useIsLandscapePhone'

// the on-screen half of walking: a layer over the canvas that turns dragging into looking, shows
// the controls, offers an Exit button, and — on touch screens — a small pad for walking. Sitting
// above the canvas also means no click or drag reaches the 3D scene's own handlers (furniture
// dragging, wall popups…) while you walk.
const PAD_BUTTONS = [
  { label: '▲', ariaLabel: 'Walk forward', key: 'forward', value: 1, col: 2, row: 1 },
  { label: '◀', ariaLabel: 'Step left', key: 'strafe', value: -1, col: 1, row: 2 },
  { label: '▶', ariaLabel: 'Step right', key: 'strafe', value: 1, col: 3, row: 2 },
  { label: '▼', ariaLabel: 'Walk backward', key: 'forward', value: -1, col: 2, row: 3 },
]

function hasTouchScreen() {
  try {
    return window.matchMedia('(pointer: coarse)').matches
  } catch {
    return false
  }
}

// how far the view zooms per pixel two fingers move apart or together (the wheel's units, see FirstPersonControls)
const PINCH_ZOOM_PER_PX = 4

export default function WalkOverlay({ onExit, moveInputRef, lookInputRef, color }) {
  const pointers = useRef(new Map()) // id -> { x, y } of each finger/pointer on the view (not the pad buttons)
  const pinchDistance = useRef(null) // gap between two fingers while pinching
  const [showPad] = useState(hasTouchScreen)
  const [running, setRunning] = useState(false) // touch has no Shift key, so running is a toggle
  const landscape = useIsLandscapePhone()
  const padSize = landscape ? 46 : 52 // smaller sideways, so the pad leaves more of a short screen to look through

  const gap = () => {
    const [a, b] = [...pointers.current.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }

  const handleLookStart = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 2) pinchDistance.current = gap()
  }

  const handleLookMove = (e) => {
    const p = pointers.current.get(e.pointerId)
    if (!p) return
    const dx = e.clientX - p.x
    const dy = e.clientY - p.y
    p.x = e.clientX
    p.y = e.clientY

    if (pointers.current.size >= 2) {
      // two fingers: pinch to zoom — fingers apart zooms in (the wheel's negative direction)
      const now = gap()
      if (pinchDistance.current != null) {
        lookInputRef.current.zoom = (lookInputRef.current.zoom ?? 0) + (pinchDistance.current - now) * PINCH_ZOOM_PER_PX
      }
      pinchDistance.current = now
      return
    }
    lookInputRef.current.dx += dx
    lookInputRef.current.dy += dy
  }

  const handleLookEnd = (e) => {
    pointers.current.delete(e.pointerId)
    pinchDistance.current = null
  }

  const press = (button) => (e) => {
    e.stopPropagation() // a held pad button must not also start a look-drag underneath it
    e.currentTarget.setPointerCapture(e.pointerId)
    moveInputRef.current[button.key] = button.value
  }
  const release = (button) => (e) => {
    e.stopPropagation()
    if (moveInputRef.current[button.key] === button.value) moveInputRef.current[button.key] = 0
  }

  return (
    <div
      onPointerDown={handleLookStart}
      onPointerMove={handleLookMove}
      onPointerUp={handleLookEnd}
      onPointerCancel={handleLookEnd}
      onWheel={(e) => {
        lookInputRef.current.zoom = (lookInputRef.current.zoom ?? 0) + e.deltaY
      }}
      style={{ position: 'absolute', inset: 0, zIndex: 20, cursor: 'grab', touchAction: 'none', userSelect: 'none' }}
    >
      <div
        style={{
          position: 'absolute',
          top: 12,
          left: '50%',
          transform: 'translateX(-50%)',
          maxWidth: 'calc(100% - 120px)',
          textAlign: 'center',
          background: color.bg,
          border: `1px solid ${color.border}`,
          borderRadius: radius.pill,
          padding: '6px 14px',
          fontSize: 12,
          color: color.text,
          boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
          pointerEvents: 'none',
        }}
      >
        {showPad
          ? 'Drag to look · Pinch to zoom · Use the pad to walk'
          : 'Drag to look · W A S D or arrow keys to walk · Shift to run · Scroll to zoom · Esc to exit'}
      </div>

      <button
        className="pixel-btn"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={onExit}
        style={{
          position: 'absolute',
          top: 12,
          right: 12,
          padding: '7px 16px',
          background: color.accent,
          border: `1px solid ${color.onAccent}`,
          borderRadius: radius.pill,
          color: color.onAccent,
          cursor: 'pointer',
          fontSize: 12,
          fontWeight: 700,
        }}
      >
        Exit
      </button>

      {showPad && (
        <div
          style={{
            position: 'absolute',
            left: 16,
            bottom: 16,
            display: 'grid',
            gridTemplateColumns: `repeat(3, ${padSize}px)`,
            gridTemplateRows: `repeat(3, ${padSize}px)`,
            gap: 4,
          }}
        >
          {PAD_BUTTONS.map((button) => (
            <button
              key={button.ariaLabel}
              className="pixel-btn"
              aria-label={button.ariaLabel}
              onPointerDown={press(button)}
              onPointerUp={release(button)}
              onPointerCancel={release(button)}
              style={{
                gridColumn: button.col,
                gridRow: button.row,
                background: color.bg,
                border: `1.5px solid ${color.text}`,
                borderRadius: radius.md,
                color: color.text,
                fontSize: 18,
                cursor: 'pointer',
                touchAction: 'none',
              }}
            >
              {button.label}
            </button>
          ))}
        </div>
      )}

      {showPad && (
        <button
          className="pixel-btn"
          aria-pressed={running}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => {
            moveInputRef.current.run = !running
            setRunning(!running)
          }}
          style={{
            position: 'absolute',
            right: 16,
            bottom: 16,
            padding: '12px 18px',
            background: running ? color.accent : color.bg,
            border: `1.5px solid ${running ? color.onAccent : color.text}`,
            borderRadius: radius.pill,
            color: running ? color.onAccent : color.text,
            cursor: 'pointer',
            fontSize: 13,
            fontWeight: 700,
          }}
        >
          {running ? 'Running' : 'Run'}
        </button>
      )}
    </div>
  )
}
