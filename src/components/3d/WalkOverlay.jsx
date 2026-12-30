import { useRef, useState } from 'react'
import { radius } from '../../theme'
import useIsLandscapePhone from '../../hooks/useIsLandscapePhone'
import WalkJoystick from './WalkJoystick'
import WalkHud from './WalkHud'
import useElementWidth from '../../hooks/useElementWidth'
import useFullscreen from '../../hooks/useFullscreen'
import { isDoubleTap, isTap } from '../../utils/walkSteering'
import { hintPillStyle, solidButtonStyle } from '../ui/uiStyles'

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

// How wide the buttons at the top right are (Map, Full screen if the browser has it, Exit) with a mouse and on a touch screen, which
// is what the room's name and the controls hint leave clear for them
const TOOLS_WIDTH = { mouse: 280, mouseNoFullscreen: 152, touch: 160, touchNoFullscreen: 108 }
const MIN_HINT_WIDTH = 300 // narrower than this and the hint drops to a row of its own, under the name and buttons

// `door` is the doorway you are at, if any: { open, toggle } — offered as a button, which is how a touch screen (with no E key) opens it
// `start` is where the walk began (and `entrance` what to call the door it began at, if it began at one); `rooms` and
// `segmentsByLevel` are what the room name, the map and the jump-to-a-room are worked out from; `fullscreenRef` points at what goes full
// screen (the 3D view, so none of the editor shows), which the walk leaves again when it ends.
export default function WalkOverlay({ onExit, moveInputRef, lookInputRef, door = null, color, rooms, segmentsByLevel, presenceRef, offset, start, entrance = null, fullscreenRef }) {
  const pointers = useRef(new Map()) // id -> { x, y } of each finger/pointer on the view (not the joystick or Run button)
  const pinchDistance = useRef(null) // gap between two fingers while pinching
  const tapCandidate = useRef(null) // the one pointer that might turn out to be a tap: { id, time, travelled }
  const lastTap = useRef(null) // the tap before this one, { time, x, y }: two close together are a double-tap
  const [showStick] = useState(hasTouchScreen)
  const [running, setRunning] = useState(false) // touch has no Shift key, so running is a toggle
  const landscape = useIsLandscapePhone()
  const stickSize = landscape ? 112 : 128 // smaller sideways, so it leaves more of a short screen to look through
  const fullscreen = useFullscreen(fullscreenRef)
  const rootRef = useRef(null)
  const width = useElementWidth(rootRef)
  // the top of the view: the room's name at the left, the buttons at the right and the hint between them — or, where the
  // hint would be squeezed (a phone held upright, a narrow window), the hint on a row of its own under the other two
  const toolsWidth = TOOLS_WIDTH[`${showStick ? 'touch' : 'mouse'}${fullscreen.supported ? '' : 'NoFullscreen'}`]
  const side = toolsWidth + 24
  const stacked = width < side * 2 + MIN_HINT_WIDTH
  const topRow = showStick ? 44 : 36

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
      // a tap: tell the walkthrough where on the view (in -1…1 screen coordinates), and it finds the floor spot. A second tap close to the
      // first is a double-tap instead: it does not walk, it edits the wall or the thing there, as a double-click does in the 3D view
      const rect = e.currentTarget.getBoundingClientRect()
      const spot = { x: ((e.clientX - rect.left) / rect.width) * 2 - 1, y: -(((e.clientY - rect.top) / rect.height) * 2 - 1) }
      const tapped = { time: performance.now(), x: e.clientX, y: e.clientY }
      if (isDoubleTap(lastTap.current, tapped)) {
        lookInputRef.current.doubleTap = { ...spot, clientX: e.clientX, clientY: e.clientY }
        lastTap.current = null
      } else {
        lookInputRef.current.tap = spot
        lastTap.current = tapped
      }
    }
    tapCandidate.current = null
    pointers.current.delete(e.pointerId)
    pinchDistance.current = null
  }

  return (
    <div
      ref={rootRef}
      onPointerDown={handleLookStart}
      onPointerMove={handleLookMove}
      onPointerUp={handleLookEnd}
      onPointerCancel={handleLookEnd}
      onWheel={(e) => {
        lookInputRef.current.zoom = (lookInputRef.current.zoom ?? 0) + e.deltaY
      }}
      style={{ position: 'absolute', inset: 0, zIndex: 20, cursor: 'grab', touchAction: 'none', userSelect: 'none' }}
    >
      <WalkHud
        {...{ rooms, segmentsByLevel, presenceRef, lookInputRef, offset, start, entrance, color, fullscreen, landscape, stickSize }}
        touch={showStick}
        chipMaxWidth={stacked ? `calc(100% - ${toolsWidth + 32}px)` : side - 20}
      >
        <button
          className="pixel-btn"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onExit}
          style={{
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
      </WalkHud>

      <div
        style={{
          ...hintPillStyle(color),
          top: stacked ? 12 + topRow + 8 : 12,
          borderRadius: radius.md,
          maxWidth: stacked ? 'calc(100% - 24px)' : `calc(100% - ${side * 2}px)`,
          textAlign: 'center',
        }}
      >
        {showStick
          ? 'Drag to look · Tap the floor to walk · Double-tap a wall or object to edit it · Pinch to zoom · Joystick to walk · Door button opens a door'
          : `Drag to look · Click the floor to walk there · Double-click a wall or object to edit it · W A S D or arrow keys to walk · Shift to run · E to open or shut a door · Scroll to zoom · ${fullscreen.supported ? 'F for full screen · ' : ''}${fullscreen.active ? 'Esc to leave full screen' : 'Esc to exit'}`}
      </div>

      {door && (
        <button
          className="pixel-btn"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={door.toggle}
          style={{
            ...solidButtonStyle(color),
            position: 'absolute',
            // held upright on a touch screen there is no room between the joystick and Run for it (nor on the map's side): it goes on the right, above Run
            ...(showStick && !landscape
              ? { right: 'calc(16px + var(--safe-right))', bottom: 'calc(68px + var(--safe-bottom))' }
              : { left: '50%', bottom: showStick ? 'calc(24px + var(--safe-bottom))' : 'calc(40px + var(--safe-bottom))', transform: 'translateX(-50%)' }),
            padding: showStick ? '14px 22px' : '9px 18px',
            fontSize: showStick ? 15 : 13,
            boxShadow: '0 2px 10px rgba(0,0,0,0.25)',
          }}
        >
          {showStick ? (door.open ? 'Shut the door' : 'Open the door') : `${door.open ? 'Shut' : 'Open'} the door (E)`}
        </button>
      )}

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
