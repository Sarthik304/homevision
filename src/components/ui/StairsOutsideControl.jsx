import { useState } from 'react'
import { OUTSIDE_SIDES, SIDE_LABEL } from '../../utils/stairsOutside'

// "+ Add stairs outside": puts a stair against the outside of the room's wall on the side picked, and says in words when there is no room for it.
// `onAdd(side)` makes it and answers { ok, message }.
export default function StairsOutsideControl({ onAdd, color, fieldLabel, inputStyle, secondaryButton }) {
  const [side, setSide] = useState('right')
  const [answer, setAnswer] = useState(null)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <label style={fieldLabel}>Which side of this room</label>
      <select aria-label="Side of the room for stairs outside" value={side} onChange={(e) => setSide(e.target.value)} style={inputStyle}>
        {OUTSIDE_SIDES.map((key) => (
          <option key={key} value={key}>
            {SIDE_LABEL[key]}
          </option>
        ))}
      </select>
      <button className="pixel-btn" onClick={() => setAnswer(onAdd(side))} style={secondaryButton}>
        + Add stairs outside
      </button>
      <div style={{ fontSize: 11, color: color.muted }}>
        A stair outside climbs to the floor above along the wall. Add a door on that wall upstairs, or an open area (terrace) on that floor, for it to arrive at.
      </div>
      {answer && (
        <div role="status" style={{ fontSize: 12, color: answer.ok ? color.text : color.danger }}>
          {answer.message}
        </div>
      )}
    </div>
  )
}
