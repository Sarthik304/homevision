import { useRef, useState } from 'react'
import { radius } from '../../theme'
import useIsLandscapePhone from '../../hooks/useIsLandscapePhone'
import WalkJoystick from './WalkJoystick'

// the on-screen half of walking: a layer over the canvas that turns dragging into looking, shows
// the controls, offers an Exit button, and — on touch screens — a joystick for walking. Sitting
// above the canvas also means no click or drag reaches the 3D scene's own handlers (furniture
// dragging, wall popups…) while you walk.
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
  const pointers = useRef(new Map()) // id -> { x, y } of each finger/pointer on the view (not the joystick or Run button)
  const pinchDistance = useRef(null) // gap between two fingers while pinching
  const [showStick] = useState(hasTouchScreen)
  const [running, setRunning] = useState(false) // touch has no Shift key, so running is a toggle
  const landscape = useIsLandscapePhone()
  const stickSize = landscape ? 112 : 128 // smaller sideways, so it leaves more of a short screen to look through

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
        {showStick
          ? 'Drag to look · Pinch to zoom · Use the joystick to walk'
          : 'Drag to look · W A S D or arrow keys to walk · Shift to run · Scroll to zoom · Esc to exit'}
      </div>

      <button
        className="pixel-btn"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={onExit}
        style={{
          position: 'absolute',
          top: 12,
          right: 'calc(12px + var(--safe-right))',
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

      {showStick && <WalkJoystick moveInputRef={moveInputRef} size={stickSize} color={color} />}

      {showStick && (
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
            right: 'calc(16px + var(--safe-right))',
            bottom: 'calc(16px + var(--safe-bottom))',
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
