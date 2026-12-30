import { useEffect, useId, useRef, useState } from 'react'
import { FLOOR_FINISHES, FLOOR_GROUPS, floorFinishOf } from '../../constants/materials'
import { FLOOR_MATERIALS } from '../../constants/floors'
import { levelName, levelOf, roomsOnLevel } from '../../constants/levels'
import { drawFloorPreview } from '../../utils/floorTextures'
import { radius } from '../../theme'
import { choiceButtonStyle } from './uiStyles'

// a small picture of one finish: its pattern in its colour, drawn the way the 3D floor is, or the colour alone where there is nothing to draw on
function Preview({ finish, size = 44 }) {
  const canvas = useRef(null)
  // (drawn a moment after the gallery opens, one picture at a time: the newer floors are drawn pixel by pixel, which takes a little while the first time)
  useEffect(() => {
    const later = setTimeout(() => {
      if (canvas.current) drawFloorPreview(canvas.current, finish.material, finish.colour)
    }, 0)
    return () => clearTimeout(later)
  }, [finish])
  return <canvas ref={canvas} width={size} height={size} aria-hidden="true" style={{ width: '100%', height: size, display: 'block', borderRadius: radius.sm, background: finish.colour }} />
}

// The floor materials: named finishes (wood shades, tiles, stone, carpet, and outdoor ones: concrete, flagstone, gravel, lawn) with a picture of each, put on this room's floor, or on every room of this
// floor or of the house at once. A finish is a pattern and a colour (constants/materials.js); the room keeps them as its floor finish and floor colour,
// with the finish's name written next to the colour, so the floor can still be changed with those afterwards.
//   room       the room being edited
//   rooms      every room of the plan (for "every room on this floor" and "in the house")
//   onApply    (roomIds, finish) => the finish is put on those floors
export default function MaterialLibrary({ room, rooms, color, onApply }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [scope, setScope] = useState('room')
  const [message, setMessage] = useState('')
  const current = floorFinishOf(room)
  const onFloor = roomsOnLevel(rooms, levelOf(room))
  const scopes = {
    room: { label: 'Just this room', rooms: [room] },
    floor: { label: `Every room on ${levelName(levelOf(room)).toLowerCase()}`, rooms: onFloor },
    house: { label: 'Every room in the house', rooms },
  }
  const sameAs = (a, b) => a.length === b.length && a.every((r) => b.includes(r))
  // (a one-storey house, or a plan with one room, has no separate "floor" or "house" to offer)
  const offered = Object.entries(scopes).filter(([key]) => key === 'room' || (key === 'floor' && onFloor.length > 1 && rooms.length > onFloor.length) || (key === 'house' && rooms.length > 1))
  const chosen = offered.some(([key]) => key === scope) ? scope : 'room'

  const apply = (finish) => {
    const targets = scopes[chosen].rooms
    onApply(targets.map((r) => r.id), finish)
    const where = targets.length === 1 ? targets[0].name : `${targets.length} rooms`
    const label = FLOOR_MATERIALS.find((m) => m.key === finish.material)?.label.toLowerCase() ?? finish.material
    setMessage(`${finish.name} (${label}) put on the floor of ${where}. Its pattern and colour are the Floor finish and Floor colour below, if you want to change them.`)
  }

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
        Floor materials{current ? `: ${current.name}` : ''}
      </button>
      {open && (
        <div id={`${id}-gallery`} style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 11, color: color.muted, lineHeight: 1.4 }}>
            Everyday names for common materials, with a picture of each. They are not a maker&rsquo;s catalogue.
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
          {FLOOR_GROUPS.map((group) => (
            <div key={group}>
              <div style={{ fontSize: 11, fontWeight: 700, color: color.muted, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 6 }}>{group}</div>
              <div role="group" aria-label={`${group} floors`} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(88px, 1fr))', gap: 6 }}>
                {FLOOR_FINISHES.filter((f) => f.group === group).map((finish) => {
                  const active = current?.key === finish.key && sameAs([room], scopes[chosen].rooms)
                  return (
                    <button
                      key={finish.key}
                      type="button"
                      className="pixel-btn"
                      aria-pressed={current?.key === finish.key}
                      aria-label={`${finish.name}, ${FLOOR_MATERIALS.find((m) => m.key === finish.material)?.label.toLowerCase()}`}
                      onClick={() => apply(finish)}
                      style={{ ...choiceButtonStyle(color, current?.key === finish.key || active, 5), display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'stretch', textAlign: 'center', lineHeight: 1.25, fontSize: 11 }}
                    >
                      <Preview finish={finish} />
                      {finish.name}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}
      <div aria-live="polite" style={{ fontSize: 11, color: color.muted, lineHeight: 1.4, marginTop: message ? 6 : 0 }}>
        {message}
      </div>
    </div>
  )
}
