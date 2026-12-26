import { useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import useHouseStore from '../../store/useHouseStore'
import useToastStore from '../../store/useToastStore'
import { getColors, radius } from '../../theme'
import { choiceButtonStyle, solidButtonStyle, textInputStyle } from './uiStyles'
import DimensionInput from './DimensionInput'
import { MIN_SPLIT_SIZE, checkJoin, checkSplit, joinCandidates, joinedName, sizeText, splitName, suggestSplitAt } from '../../utils/roomSplitMerge'
import { openingRange } from '../../utils/wallPlan2d'

// Join two rooms into one, or split one in two, from the room's panel (the geometry is utils/roomSplitMerge.js; the store's
// joinRooms and splitRoom make the change as one undo step). The two halves of this file: JoinPanel and SplitPanel, each
// opened from a button; JoinSelectedPair is the same join for when two rooms are picked on the plan at once.

const label = (color) => ({ fontSize: 12, color: color.muted, display: 'block', marginBottom: 6 })
const note = (color) => ({ fontSize: 11, color: color.muted, lineHeight: 1.45, margin: 0 })
const refusal = (color) => ({ fontSize: 12, color: color.danger, lineHeight: 1.45, margin: 0, padding: '8px 10px', border: `1px solid ${color.danger}`, borderRadius: radius.sm })
const ghostButton = (color) => ({ background: 'transparent', border: 'none', color: color.brand, cursor: 'pointer', fontSize: 11, fontWeight: 700, padding: 0, textAlign: 'left' })
const outlineButton = (color, open) => ({ ...choiceButtonStyle(color, open, '8px 6px'), borderRadius: radius.pill, fontSize: 12, fontWeight: 700 })
const actionButton = (color, enabled) => ({ ...solidButtonStyle(color), width: '100%', opacity: enabled ? 1 : 0.45, cursor: enabled ? 'pointer' : 'default' })

const showToast = (message) => useToastStore.getState().show(message)

// "Join a neighbour" and "Split in two" for the selected room; `onResult` is called after a room has been joined or split
export default function RoomJoinSplit({ room, onResult }) {
  const darkMode = useHouseStore((s) => s.darkMode)
  const color = getColors(darkMode)
  const [open, setOpen] = useState(null) // 'join' | 'split' | null
  const toggle = (which) => setOpen((now) => (now === which ? null : which))

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: color.muted, textTransform: 'uppercase', letterSpacing: 0.6 }}>Join or split</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <button className="pixel-btn" aria-expanded={open === 'join'} onClick={() => toggle('join')} style={outlineButton(color, open === 'join')}>
          Join a neighbour
        </button>
        <button className="pixel-btn" aria-expanded={open === 'split'} onClick={() => toggle('split')} style={outlineButton(color, open === 'split')}>
          Split in two
        </button>
      </div>
      {open === 'join' && <JoinPanel room={room} onDone={() => { setOpen(null); onResult?.() }} />}
      {open === 'split' && <SplitPanel room={room} onDone={() => { setOpen(null); onResult?.() }} />}
    </div>
  )
}

// Two rooms picked together on the plan (shift-click, or a box dragged over them): offers to join them
export function JoinSelectedPair({ onResult }) {
  const { rooms, selectedRoomIds, darkMode } = useHouseStore(useShallow((s) => ({ rooms: s.rooms, selectedRoomIds: s.selectedRoomIds, darkMode: s.darkMode })))
  const color = getColors(darkMode)
  if (selectedRoomIds.length !== 2) return null
  const [first, second] = selectedRoomIds.map((id) => rooms.find((r) => r.id === id))
  if (!first || !second) return null
  return (
    <div style={{ marginBottom: 16, display: 'flex', flexDirection: 'column', gap: 10, padding: 10, background: color.surface, borderRadius: radius.sm }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: color.text }}>
        {first.name} and {second.name} are selected
      </div>
      <JoinPanel key={`${first.id}-${second.id}`} room={first} fixedOther={second} onDone={onResult} />
    </div>
  )
}

// ---- joining

function JoinPanel({ room, fixedOther = null, onDone }) {
  const { rooms, unit, darkMode } = useHouseStore(useShallow((s) => ({ rooms: s.rooms, unit: s.unit, darkMode: s.darkMode })))
  const color = getColors(darkMode)
  const inputStyle = textInputStyle(color)
  const candidates = fixedOther ? [] : joinCandidates(rooms, room.id, { unit })
  const [picked, setPicked] = useState('')
  const [typedName, setTypedName] = useState(null)
  const [swapped, setSwapped] = useState(false) // keep the other room's colours and floor instead

  const pickedId = fixedOther ? String(fixedOther.id) : picked || (candidates.length === 1 ? String(candidates[0].room.id) : '')
  const other = fixedOther ?? candidates.find((c) => String(c.room.id) === pickedId)?.room ?? null

  if (!fixedOther && candidates.length === 0) {
    return <p style={note(color)}>No other room on this floor touches this one. Drag a room so that it sits against this one, then join them.</p>
  }

  const [keep, absorb] = swapped ? [other, room] : [room, other]
  const check = other ? checkJoin(keep, absorb, { unit }) : null
  const name = typedName ?? (other ? joinedName(keep, absorb) : '')

  const join = () => {
    const result = useHouseStore.getState().joinRooms(keep.id, absorb.id, name)
    showToast(result.ok ? result.message : result.reason)
    if (result.ok) onDone?.()
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {!fixedOther && (
        <div>
          <label htmlFor={`join-with-${room.id}`} style={label(color)}>Join {room.name} with</label>
          <select
            id={`join-with-${room.id}`}
            value={pickedId}
            onChange={(e) => {
              setPicked(e.target.value)
              setTypedName(null)
              setSwapped(false)
            }}
            style={inputStyle}
          >
            <option value="">Choose a room…</option>
            {candidates.map(({ room: next }) => (
              <option key={next.id} value={String(next.id)}>
                {next.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {check && !check.ok && (
        <p role="alert" style={refusal(color)}>
          {check.reason}
        </p>
      )}

      {check?.ok && (
        <>
          <p style={note(color)}>
            {check.plan.shape === 'L'
              ? `Together they make an L-shaped room that fits in a ${sizeText(check.plan.width, check.plan.height, unit)} box.`
              : `Together they make one ${sizeText(check.plan.width, check.plan.height, unit)} room.`}{' '}
            The wall between them, and any doors, windows or pictures on it, will go. Furniture stays where it is.
          </p>
          <div>
            <label htmlFor={`join-name-${room.id}`} style={label(color)}>Name of the joined room</label>
            <input id={`join-name-${room.id}`} value={name} onChange={(e) => setTypedName(e.target.value)} maxLength={80} style={inputStyle} />
          </div>
          <p style={note(color)}>
            It keeps the colours and floor of {keep.name}.{' '}
            <button className="pixel-btn" onClick={() => { setSwapped((s) => !s); setTypedName(null) }} style={ghostButton(color)}>
              Keep {absorb.name}&apos;s instead
            </button>
          </p>
        </>
      )}

      <button className="pixel-btn" disabled={!check?.ok} onClick={join} style={actionButton(color, Boolean(check?.ok))}>
        Join into one room
      </button>
    </div>
  )
}

// ---- splitting

const SIDES = { down: ['left', 'right'], across: ['top', 'bottom'] }

// the room drawn small, with the new wall and its doors and windows
function SplitDiagram({ room, axis, at, color }) {
  const W = 200
  const H = 104
  const scale = Math.min((W - 16) / room.width, (H - 16) / room.height)
  const w = room.width * scale
  const h = room.height * scale
  const ox = (W - w) / 2
  const oy = (H - h) / 2
  const cut = Math.min(Math.max(at, 0), axis === 'down' ? room.width : room.height) * scale
  const marks = [
    ...(room.doors ?? []).map((item) => ({ item, stroke: color.brand })),
    ...(room.windows ?? []).map((item) => ({ item, stroke: color.window })),
  ]
  return (
    <svg role="img" aria-label="The room, with the new wall drawn across it" viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', maxHeight: 120, display: 'block' }}>
      <rect x={ox} y={oy} width={w} height={h} fill={color.bg} stroke={color.text} strokeWidth={2} />
      {axis === 'down' ? (
        <line x1={ox + cut} y1={oy} x2={ox + cut} y2={oy + h} stroke={color.danger} strokeWidth={3} strokeDasharray="5 3" />
      ) : (
        <line x1={ox} y1={oy + cut} x2={ox + w} y2={oy + cut} stroke={color.danger} strokeWidth={3} strokeDasharray="5 3" />
      )}
      {marks.map(({ item, stroke }) => {
        const sideways = item.wall === 'left' || item.wall === 'right'
        const [from, to] = openingRange(sideways ? room.height : room.width, item)
        const fixed = { top: oy, bottom: oy + h, left: ox, right: ox + w }[item.wall]
        if (fixed === undefined) return null
        return sideways ? (
          <line key={item.id} x1={fixed} y1={oy + from * scale} x2={fixed} y2={oy + to * scale} stroke={stroke} strokeWidth={5} />
        ) : (
          <line key={item.id} x1={ox + from * scale} y1={fixed} x2={ox + to * scale} y2={fixed} stroke={stroke} strokeWidth={5} />
        )
      })}
    </svg>
  )
}

function SplitPanel({ room, onDone }) {
  const { unit, darkMode } = useHouseStore(useShallow((s) => ({ unit: s.unit, darkMode: s.darkMode })))
  const color = getColors(darkMode)
  const inputStyle = textInputStyle(color)
  const rooms = useHouseStore((s) => s.rooms)
  const [axis, setAxis] = useState(room.width >= room.height ? 'down' : 'across') // (cut the long way round: the parts stay roomy)
  const extent = axis === 'down' ? room.width : room.height
  const [at, setAt] = useState(() => suggestSplitAt(room, axis, { unit }) ?? extent / 2)
  const [typedName, setTypedName] = useState(null)

  const chooseAxis = (next) => {
    setAxis(next)
    setAt(suggestSplitAt(room, next, { unit }) ?? (next === 'down' ? room.width : room.height) / 2)
  }

  const check = checkSplit(room, axis, at, { unit })
  if (!check.ok && ['locked', 'shape', 'turned', 'missing'].includes(check.code)) {
    return (
      <p role="alert" style={refusal(color)}>
        {check.reason}
      </p>
    )
  }

  const [firstSide, secondSide] = SIDES[axis]
  const clamped = Math.min(extent - MIN_SPLIT_SIZE, Math.max(MIN_SPLIT_SIZE, at))
  const sizes = axis === 'down' ? [[at, room.height], [room.width - at, room.height]] : [[room.width, at], [room.width, room.height - at]]
  const name = typedName ?? splitName(room.name, rooms)

  const split = () => {
    const result = useHouseStore.getState().splitRoom(room.id, { axis, at, name })
    showToast(result.ok ? result.message : result.reason)
    if (result.ok) onDone?.()
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div>
        <span style={label(color)}>Which way does the new wall run?</span>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          {[
            ['down', 'Down'],
            ['across', 'Across'],
          ].map(([key, text]) => (
            <button key={key} className="pixel-btn" aria-pressed={axis === key} onClick={() => chooseAxis(key)} style={choiceButtonStyle(color, axis === key, '7px 0')}>
              {text}
            </button>
          ))}
        </div>
        <p style={{ ...note(color), marginTop: 6 }}>
          {axis === 'down' ? 'A wall running down the room, from the top wall to the bottom wall: a room on the left and a room on the right.' : 'A wall running across the room, from the left wall to the right wall: a room above and a room below.'}
        </p>
      </div>

      <SplitDiagram room={room} axis={axis} at={at} color={color} />

      <div>
        <label htmlFor={`split-at-${room.id}`} style={label(color)}>
          Distance of the new wall from the {firstSide} wall ({unit})
        </label>
        <DimensionInput label="Distance of the new wall" valueMeters={at} unit={unit} min={MIN_SPLIT_SIZE} max={extent - MIN_SPLIT_SIZE} onCommit={setAt} style={inputStyle} />
        <input
          id={`split-at-${room.id}`}
          type="range"
          aria-label="Slide the new wall"
          min={MIN_SPLIT_SIZE}
          max={Math.max(MIN_SPLIT_SIZE, extent - MIN_SPLIT_SIZE)}
          step={0.05}
          value={clamped}
          onChange={(e) => setAt(Math.round(parseFloat(e.target.value) * 100) / 100)}
          style={{ width: '100%', marginTop: 6 }}
        />
      </div>

      <p style={note(color)}>
        {firstSide[0].toUpperCase() + firstSide.slice(1)}: {sizeText(sizes[0][0], sizes[0][1], unit)} · {secondSide[0].toUpperCase() + secondSide.slice(1)}: {sizeText(sizes[1][0], sizes[1][1], unit)}. Doors and windows go to the room whose wall they are on, and furniture to the room it stands in.
      </p>

      {!check.ok && (
        <p role="alert" style={refusal(color)}>
          {check.reason}
        </p>
      )}

      <div>
        <label htmlFor={`split-name-${room.id}`} style={label(color)}>Name of the {secondSide} room</label>
        <input id={`split-name-${room.id}`} value={name} onChange={(e) => setTypedName(e.target.value)} maxLength={80} style={inputStyle} />
      </div>

      <button className="pixel-btn" disabled={!check.ok} onClick={split} style={actionButton(color, check.ok)}>
        Split into two rooms
      </button>
    </div>
  )
}
