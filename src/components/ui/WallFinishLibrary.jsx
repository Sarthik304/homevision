import { useEffect, useId, useRef, useState } from 'react'
import { WALL_FINISHES, roomFinish } from '../../constants/wallFinishes'
import { roomPaint } from '../../constants/paintFinishes'
import { levelName, levelOf, roomsOnLevel } from '../../constants/levels'
import { drawWallPreview } from '../../utils/wallTextures'
import { radius } from '../../theme'
import { choiceButtonStyle } from './uiStyles'
import PaintFinishChips from './PaintFinishChips'

// a small picture of one finish: its pattern in the wall's colour, drawn the way the 3D wall is, or the colour alone for plain paint and where there is nothing to draw on
function Preview({ finish, hex, width = 96, height = 44 }) {
  const canvas = useRef(null)
  // (drawn a moment after the gallery opens, one picture at a time: the worn finishes are drawn pixel by pixel, which takes a little while the first time)
  useEffect(() => {
    const later = setTimeout(() => {
      if (canvas.current) drawWallPreview(canvas.current, finish?.key ?? 'plain', hex)
    }, 0)
    return () => clearTimeout(later)
  }, [finish, hex])
  return <canvas ref={canvas} width={width} height={height} aria-hidden="true" style={{ width: '100%', height, objectFit: 'cover', display: 'block', borderRadius: radius.sm, background: hex }} />
}

const SIDES = [
  { key: 'inside', label: 'Inside', slot: 'wallColor', where: 'the inside of the walls' },
  { key: 'outside', label: 'Outside', slot: 'exteriorColor', where: 'the outside of the walls' },
]

// The wall finishes (brick, stone cladding, wood panelling, small tiles, plaster texture, lap siding, weathered plaster, roughcast, bare concrete): a pattern for the walls of this room, or every room of
// this floor or of the house, for the side that looks into the room or the side that looks out. They show in the 3D view only (the 2D plan keeps
// the wall colour), and the wall's colour tints the pattern, so the colours above still change how a finish looks. They are drawn patterns, not
// photographs. Plain paint is the usual wall and takes the finish away. Above them, the paint finishes (matt, satin, glossy, metallic, velvet, sand, orange
// peel, stipple) are how the paint itself looks, on the same side and for the same rooms: a side has a paint finish or a wall finish, not both.
// (All of that is said in the Help: panel-finishes.)
//   room       the room being edited
//   rooms      every room of the plan (for "every room on this floor" and "in the house")
//   onApply    (roomIds, 'inside' | 'outside', finishKey | null) => the finish is put on those rooms' walls
//   onPaint    (roomIds, 'inside' | 'outside', paintFinishKey | null) => the paint finish is put on those rooms' walls
//   onColour   (roomIds, 'wallColor' | 'exteriorColor', hex, { name }) => a colour is put on those rooms (the finish's usual one, when asked for)
export default function WallFinishLibrary({ room, rooms, color, onApply, onPaint = () => {}, onColour }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [side, setSide] = useState('inside')
  const [scope, setScope] = useState('room')
  const [done, setDone] = useState(null) // { finish, side, ids, where } for what was just put on, to say so (and to offer its usual colour)
  const sideInfo = SIDES.find((s) => s.key === side)
  const current = roomFinish(room, side)
  // the colour the pattern is tinted with on this side
  const tint = side === 'outside' ? (room.exteriorColor ?? room.wallColor) : room.wallColor
  const currentPaint = roomPaint(room, side)
  // what each side has, a wall finish or else a paint finish (the keys of the two lists never match)
  const insideNow = roomFinish(room, 'inside') ?? roomPaint(room, 'inside')
  const outsideNow = roomFinish(room, 'outside') ?? roomPaint(room, 'outside')

  const onFloor = roomsOnLevel(rooms, levelOf(room))
  const scopes = {
    room: { label: 'Just this room', rooms: [room] },
    floor: { label: `Every room on ${levelName(levelOf(room)).toLowerCase()}`, rooms: onFloor },
    house: { label: 'Every room in the house', rooms },
  }
  // (a one-storey house, or a plan with one room, has no separate "floor" or "house" to offer)
  const offered = Object.entries(scopes).filter(([key]) => key === 'room' || (key === 'floor' && onFloor.length > 1 && rooms.length > onFloor.length) || (key === 'house' && rooms.length > 1))
  const chosen = offered.some(([key]) => key === scope) ? scope : 'room'

  const apply = (finish) => {
    const targets = scopes[chosen].rooms
    const ids = targets.map((r) => r.id)
    onApply(ids, side, finish?.key ?? null)
    setDone({ finish, side, ids, where: targets.length === 1 ? targets[0].name : `${targets.length} rooms` })
  }

  const applyPaint = (paint) => {
    const targets = scopes[chosen].rooms
    const ids = targets.map((r) => r.id)
    onPaint(ids, side, paint?.key ?? null)
    setDone({ finish: null, paint: paint ?? { name: 'Matt' }, side, ids, where: targets.length === 1 ? targets[0].name : `${targets.length} rooms` })
  }

  const summary = [insideNow && (outsideNow?.key === insideNow.key ? insideNow.name : `${insideNow.name} inside`), outsideNow && outsideNow.key !== insideNow?.key && `${outsideNow.name} outside`].filter(Boolean).join(', ')
  const doneSide = done && SIDES.find((s) => s.key === done.side)

  return (
    <div data-roomy>
      <button
        type="button"
        className="pixel-btn"
        aria-expanded={open}
        aria-controls={`${id}-gallery`}
        onClick={() => setOpen((o) => !o)}
        style={{ ...choiceButtonStyle(color, open, '8px 10px'), width: '100%', textAlign: 'left' }}
      >
        Wall finish{summary ? `: ${summary}` : ''}
      </button>
      {open && (
        <div id={`${id}-gallery`} style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div>
            <div id={`${id}-side`} style={{ fontSize: 12, color: color.muted, marginBottom: 4 }}>
              Which side
            </div>
            <div role="group" aria-labelledby={`${id}-side`} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              {SIDES.map((s) => (
                <button key={s.key} type="button" className="pixel-btn" aria-pressed={side === s.key} onClick={() => setSide(s.key)} style={choiceButtonStyle(color, side === s.key, '8px 10px')}>
                  {s.label}
                </button>
              ))}
            </div>
          </div>
          {offered.length > 1 && (
            <div>
              <label htmlFor={`${id}-scope`} style={{ fontSize: 12, color: color.muted, display: 'block', marginBottom: 4 }}>
                Put it on
              </label>
              <select
                id={`${id}-scope`}
                value={chosen}
                onChange={(e) => setScope(e.target.value)}
                style={{ width: '100%', padding: '8px 10px', background: color.bg, border: `1px solid ${color.borderInput}`, borderRadius: radius.sm, color: color.text, fontSize: 13, boxSizing: 'border-box' }}
              >
                {offered.map(([key, { label }]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <div style={{ fontSize: 12, color: color.muted, marginBottom: 4 }}>
              Paint finish
            </div>
            <PaintFinishChips label={`Paint finishes for ${sideInfo.where}`} current={currentPaint} muted={Boolean(current)} hex={tint} side={sideInfo.label.toLowerCase()} color={color} onPick={applyPaint} />
          </div>
          <div>
            <div style={{ fontSize: 12, color: color.muted, marginBottom: 4 }}>Pattern</div>
            <div role="group" aria-label={`Wall finishes for ${sideInfo.where}`} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(88px, 1fr))', gap: 6 }}>
              {[null, ...WALL_FINISHES].map((finish) => {
                const name = finish?.name ?? 'Plain paint'
                const on = (current?.key ?? null) === (finish?.key ?? null)
                return (
                  <button
                    key={finish?.key ?? 'plain'}
                    type="button"
                    className="pixel-btn"
                    aria-pressed={on}
                    aria-label={`${name}, ${sideInfo.label.toLowerCase()}`}
                    onClick={() => apply(finish)}
                    style={{ ...choiceButtonStyle(color, on, 5), display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'stretch', textAlign: 'center', lineHeight: 1.25, fontSize: 11 }}
                  >
                    <Preview finish={finish} hex={tint} />
                    {name}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}
      <div aria-live="polite" style={{ fontSize: 11, color: color.muted, lineHeight: 1.4, marginTop: done ? 6 : 0 }}>
        {done &&
          (done.paint
            ? `${done.paint.name} paint put on ${doneSide.where} of ${done.where}, in the 3D view.`
            : done.finish
              ? `${done.finish.name} put on ${doneSide.where} of ${done.where}, in the 3D view.`
              : `Plain paint put on ${doneSide.where} of ${done.where}.`)}
      </div>
      {done?.finish?.suggest && (
        <button
          type="button"
          className="pixel-btn"
          onClick={() => {
            onColour(done.ids, doneSide.slot, done.finish.suggest.hex, { name: done.finish.suggest.name })
            setDone({ ...done, finish: { ...done.finish, suggest: null } }) // (offered once: the colour is on now)
          }}
          style={{ ...choiceButtonStyle(color, false, '6px 10px'), marginTop: 6, width: '100%', textAlign: 'left' }}
        >
          Use {done.finish.suggest.name.toLowerCase()} as the {doneSide.slot === 'exteriorColor' ? 'outside wall' : 'wall'} colour too
        </button>
      )}
    </div>
  )
}
