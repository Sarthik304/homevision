import { useRef, useState } from 'react'
import { radius } from '../../theme'
import useIsLandscapePhone from '../../hooks/useIsLandscapePhone'
import WalkJoystick from './WalkJoystick'
import { isTap } from '../../utils/walkSteering'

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

// `door` is the doorway you are at, if any: { open, toggle } — offered as a button, which is how a touch screen (with no E key) opens it
export default function WalkOverlay({ onExit, moveInputRef, lookInputRef, door = null, color }) {
  const pointers = useRef(new Map()) // id -> { x, y } of each finger/pointer on the view (not the joystick or Run button)
  const pinchDistance = useRef(null) // gap between two fingers while pinching
  const tapCandidate = useRef(null) // the one pointer that might turn out to be a tap: { id, time, travelled }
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
    // a press only counts as a possible tap when it is the only pointer down
    tapCandidate.current = pointers.current.size === 0 ? { id: e.pointerId, time: performance.now(), travelled: 0 } : null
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
    if (tapCandidate.current?.id === e.pointerId) tapCandidate.current.travelled += Math.hypot(dx, dy)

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
    const candidate = tapCandidate.current
    if (e.type === 'pointerup' && candidate?.id === e.pointerId && isTap({ distance: candidate.travelled, ms: performance.now() - candidate.time })) {
      // a tap: tell the walkthrough where on the view (in -1…1 screen coordinates), and it finds the floor spot
      const rect = e.currentTarget.getBoundingClientRect()
      lookInputRef.current.tap = { x: ((e.clientX - rect.left) / rect.width) * 2 - 1, y: -(((e.clientY - rect.top) / rect.height) * 2 - 1) }
    }
    tapCandidate.current = null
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
          ? 'Drag to look · Tap the floor to walk there · Pinch to zoom · Use the joystick to walk · Tap the door button to open a door'
          : 'Drag to look · Click the floor to walk there · W A S D or arrow keys to walk · Shift to run · E to open or shut a door · Scroll to zoom · Esc to exit'}
      </div>

      {door && (
        <button
          className="pixel-btn"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={door.toggle}
          style={{
            position: 'absolute',
            left: '50%',
            bottom: showStick ? 'calc(24px + var(--safe-bottom))' : 'calc(40px + var(--safe-bottom))',
            transform: 'translateX(-50%)',
            padding: showStick ? '14px 22px' : '9px 18px',
            background: color.brand,
            border: `1px solid ${color.brand}`,
            borderRadius: radius.pill,
            color: color.onBrand,
            cursor: 'pointer',
            fontSize: showStick ? 15 : 13,
            fontWeight: 700,
            boxShadow: '0 2px 10px rgba(0,0,0,0.25)',
          }}
        >
          {showStick ? (door.open ? 'Shut the door' : 'Open the door') : `${door.open ? 'Shut' : 'Open'} the door (E)`}
        </button>
      )}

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
