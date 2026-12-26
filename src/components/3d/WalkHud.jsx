import { useEffect, useRef, useState } from 'react'
import { radius } from '../../theme'
import { hintPillStyle } from '../ui/uiStyles'
import WalkMinimap from './WalkMinimap'
import useWalkPlace from '../../hooks/useWalkPlace'
import { levelName } from '../../constants/levels'
import { getSpawnYaw } from '../../utils/walkGeometry'
import { roomSpot, roomTitle } from '../../utils/walkPlaces'

// What the walkthrough shows about where you are: the name of the room you are in (top left), a map of the floor
// (a corner of its own, off with the Map button or the M key), the Map and Full screen buttons beside Exit (top right),
// and the F key for full screen. Laid out by WalkOverlay, which says whether the top is one row or two (`stacked`).
const MAP_KEY = 'homevision:walk-map'
const NOTE_MS = 7000 // how long "You are at the main door" stays under the room's name
const TOOLS_GAP = 8 // px between the buttons at the top right

const readMapChoice = () => {
  try {
    return localStorage.getItem(MAP_KEY) !== '0'
  } catch {
    return true
  }
}
const saveMapChoice = (shown) => {
  try {
    localStorage.setItem(MAP_KEY, shown ? '1' : '0')
  } catch {
    // (storage is off: the choice just lasts this walk)
  }
}

// where the map goes, and how big it may be, for the kind of screen — always clear of the joystick and Run button (touch) or the door button (a mouse)
function mapPlace({ touch, landscape, stickSize }) {
  if (!touch) return { maxWidth: 240, maxHeight: 170, style: { left: 'calc(12px + var(--safe-left))', bottom: 12 } }
  // sideways there is no height to stack things in: the map goes over on the right, above the Run button
  if (landscape) return { maxWidth: 160, maxHeight: 110, style: { right: 'calc(16px + var(--safe-right))', bottom: 'calc(68px + var(--safe-bottom))' } }
  // held upright, it sits on the left just above the joystick
  return { maxWidth: 150, maxHeight: 120, style: { left: 'calc(16px + var(--safe-left))', bottom: `calc(${16 + stickSize + 8}px + var(--safe-bottom))` } }
}

function Icon({ children }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {children}
    </svg>
  )
}
const MapIcon = () => (
  <Icon>
    <path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z" />
    <path d="M9 4v13.5M15 6.5V20" />
  </Icon>
)
const EnterFullscreenIcon = () => (
  <Icon>
    <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
  </Icon>
)
const LeaveFullscreenIcon = () => (
  <Icon>
    <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
  </Icon>
)

// a round-ended button for the corner: an icon on its own on a touch screen (44 px square, as big as a finger needs), with its name beside it with a mouse
function ToolButton({ label, title, icon, pressed, touch, onClick, color }) {
  return (
    <button
      className="pixel-btn"
      aria-label={label}
      aria-pressed={pressed}
      title={title}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onClick}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        minWidth: touch ? 44 : 0,
        minHeight: touch ? 44 : 0,
        padding: touch ? 0 : '6px 12px',
        background: pressed ? color.brandTint : color.bg,
        border: `1.5px solid ${pressed ? color.brand : color.text}`,
        borderRadius: radius.pill,
        color: pressed ? color.brand : color.text,
        cursor: 'pointer',
        fontSize: 12,
        fontWeight: 700,
        whiteSpace: 'nowrap',
      }}
    >
      {icon}
      {!touch && label}
    </button>
  )
}

export default function WalkHud({ rooms, segmentsByLevel, presenceRef, lookInputRef, offset, start, entrance, color, touch, landscape, stickSize, chipMaxWidth, fullscreen, children }) {
  const levelsTotal = segmentsByLevel.length
  const place = useWalkPlace({ presenceRef, rooms, offset, levelsTotal, start })
  const startRoomId = useRef(place.roomId)
  const room = rooms.find((r) => r.id === place.roomId) ?? null
  const [mapShown, setMapShown] = useState(readMapChoice)
  const [noteOn, setNoteOn] = useState(Boolean(entrance))

  useEffect(() => {
    if (!entrance) return undefined
    const timer = setTimeout(() => setNoteOn(false), NOTE_MS)
    return () => clearTimeout(timer)
  }, [entrance])

  const toggleMap = () => {
    setMapShown((was) => {
      saveMapChoice(!was)
      return !was
    })
  }

  // M for the map and F for full screen; (never with Ctrl/Cmd/Alt, which are the browser's own shortcuts such as Find)
  const keys = useRef(null)
  keys.current = { toggleMap, toggleFullscreen: fullscreen.supported ? fullscreen.toggle : null }
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return
      if (e.code === 'KeyM') keys.current.toggleMap()
      else if (e.code === 'KeyF') keys.current.toggleFullscreen?.()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // a tap on a room of the map: stand in the roomiest spot of it, looking along its longest clear view (FirstPersonControls does the moving)
  const goToRoom = (target) => {
    const segments = segmentsByLevel[place.level] ?? []
    const spot = roomSpot(target, segments)
    lookInputRef.current.teleport = { x: spot.x, z: spot.z, yaw: getSpawnYaw(spot, segments) }
  }

  const map = mapPlace({ touch, landscape, stickSize })
  // "At the main door", for a few seconds after a walk starts at a door and until you leave the room it started in (a second line takes the floor's name after)
  const note = entrance && noteOn && place.roomId === startRoomId.current ? `At the ${entrance}` : null

  return (
    <>
      <div
        role="status"
        style={{ ...hintPillStyle(color), left: 'calc(12px + var(--safe-left))', transform: 'none', borderRadius: radius.md, padding: '5px 12px', maxWidth: chipMaxWidth, boxSizing: 'border-box', overflow: 'hidden' }}
      >
        <div style={{ fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{room ? roomTitle(room) : 'Outside the house'}</div>
        {(note || levelsTotal > 1) && <div style={{ fontSize: 11, color: color.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{note ?? levelName(place.level)}</div>}
      </div>

      <div style={{ position: 'absolute', top: 12, right: 'calc(12px + var(--safe-right))', display: 'flex', alignItems: 'center', gap: TOOLS_GAP }}>
        <ToolButton label="Map" title="Show or hide the map (M)" icon={<MapIcon />} pressed={mapShown} touch={touch} onClick={toggleMap} color={color} />
        {fullscreen.supported && (
          <ToolButton
            label="Full screen"
            title={fullscreen.active ? 'Leave full screen (F or Esc)' : 'Fill the screen with the walk (F)'}
            icon={fullscreen.active ? <LeaveFullscreenIcon /> : <EnterFullscreenIcon />}
            pressed={fullscreen.active}
            touch={touch}
            onClick={fullscreen.toggle}
            color={color}
          />
        )}
        {children}
      </div>

      {mapShown && (
        <WalkMinimap
          rooms={rooms}
          level={place.level}
          currentRoomId={place.roomId}
          presenceRef={presenceRef}
          offset={offset}
          color={color}
          maxWidth={map.maxWidth}
          maxHeight={map.maxHeight}
          style={map.style}
          touch={touch}
          onGoToRoom={goToRoom}
        />
      )}
    </>
  )
}
