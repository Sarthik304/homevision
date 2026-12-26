import { useState } from 'react'
import { radius } from '../../theme'
import { fromDisplayLength, roundDisplayLength } from '../../utils/units'
import { MAX_WALL_THICKNESS, MIN_WALL_THICKNESS, outerThickness, planThickness, sameThickness, sharedThickness, thicknessBoth, thicknessPresets, thicknessText } from '../../utils/wallThickness'
import { choiceButtonStyle, textInputStyle } from './uiStyles'

// How many decimals to type a thickness with in each unit: a wall is a fraction of a metre, a yard or a foot
const DECIMALS = { m: 3, yd: 3, ft: 3, in: 2 }
const EXAMPLE = { m: '0.23', yd: '0.25', ft: '0.75', in: '9' } // a usual wall (about 9 in), written in each unit
const UNIT_NAME = { m: 'metres', yd: 'yards', ft: 'feet', in: 'inches' }

// One thickness to choose: the usual sizes as buttons and an exact one to type, in the unit the plan is shown in. `meters` is the thickness
// now, or null where the walls differ ("Mixed"). `onPick` gets the new one in metres, kept to what a wall can be built to.
function ThicknessPicker({ name, subject = name, note, meters, unit, color, onPick }) {
  const [draft, setDraft] = useState(null) // what is being typed, until it is set
  const [message, setMessage] = useState(null)
  const mixed = meters === null
  const shown = draft ?? (mixed ? '' : String(roundDisplayLength(meters, unit, DECIMALS[unit])))
  const limits = `${thicknessText(MIN_WALL_THICKNESS, unit)} to ${thicknessText(MAX_WALL_THICKNESS, unit)}`

  const pick = (wanted, spoken) => {
    const kept = Math.min(MAX_WALL_THICKNESS, Math.max(MIN_WALL_THICKNESS, wanted))
    setDraft(null)
    setMessage(
      kept !== wanted
        ? `Walls can be ${limits} thick, so ${subject.toLowerCase()} are now ${thicknessText(kept, unit)}.`
        : sameThickness(kept, meters ?? -1)
          ? `${subject} are already ${spoken ?? thicknessText(kept, unit)}.`
          : `${subject} are now ${spoken ?? thicknessText(kept, unit)}.`
    )
    onPick(kept)
  }

  const setTyped = () => {
    if (draft === null) return
    const typed = parseFloat(draft.replace(',', '.'))
    if (!Number.isFinite(typed) || typed <= 0) {
      setDraft(null)
      setMessage(`Type a thickness as a number, like ${EXAMPLE[unit]}. Walls can be ${limits} thick.`)
      return
    }
    pick(fromDisplayLength(typed, unit))
  }

  const presets = thicknessPresets(unit)
  return (
    <div data-roomy style={{ marginTop: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: color.text }}>{name}</span>
        <span data-thickness-now style={{ fontSize: 12, color: color.muted }}>
          {mixed ? 'Mixed' : thicknessBoth(meters)}
        </span>
      </div>
      <div style={{ fontSize: 11, color: color.muted, lineHeight: 1.4, margin: '2px 0 6px' }}>{note}</div>
      <div role="group" aria-label={`${name}: usual sizes`} style={{ display: 'grid', gridTemplateColumns: `repeat(${presets.length}, 1fr)`, gap: 6 }}>
        {presets.map(({ meters: size, label }) => {
          const active = !mixed && sameThickness(size, meters)
          return (
            <button
              key={label}
              className="pixel-btn"
              aria-pressed={active}
              onClick={() => pick(size, label)}
              style={{ ...choiceButtonStyle(color, active, '7px 0'), whiteSpace: 'nowrap' }}
            >
              {label}
            </button>
          )
        })}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6 }}>
        <input
          type="text"
          inputMode="decimal"
          aria-label={`${name}: exact thickness in ${UNIT_NAME[unit]}`}
          placeholder={mixed ? 'Mixed' : undefined}
          value={shown}
          onFocus={(e) => e.target.select()}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={setTyped}
          onKeyDown={(e) => e.key === 'Enter' && setTyped()}
          style={{ ...textInputStyle(color), flex: 1, minWidth: 0 }}
        />
        <span style={{ fontSize: 12, color: color.muted }}>{unit}</span>
        <button
          className="pixel-btn"
          onClick={setTyped}
          disabled={draft === null}
          style={{ ...choiceButtonStyle(color, false, '8px 12px'), opacity: draft === null ? 0.5 : 1, cursor: draft === null ? 'default' : 'pointer', borderRadius: radius.sm }}
        >
          Set
        </button>
      </div>
      <div aria-live="polite" style={{ fontSize: 11, color: color.muted, lineHeight: 1.4, minHeight: message ? undefined : 0, marginTop: message ? 4 : 0 }}>
        {message}
      </div>
    </div>
  )
}

// The plan's walls: how thick the outside ones are and how thick the inner ones are (the walls between rooms and the ones drawn
// inside a room), for every room on every floor. Thicker walls take more floor, so the Area card below follows.
export default function WallThickness({ rooms, unit, color, sectionHeader, onChange }) {
  if (rooms.length === 0) return null
  const { outer, inner } = planThickness(rooms)
  return (
    <div style={{ marginTop: 20 }}>
      <div style={{ ...sectionHeader, marginBottom: 2 }}>Walls</div>
      <ThicknessPicker
        name="Outer walls"
        note="The walls that face outdoors."
        meters={outer}
        unit={unit}
        color={color}
        onPick={(meters) => onChange({ outer: meters })}
      />
      <ThicknessPicker
        name="Inner walls"
        note="The walls between rooms, and the ones drawn inside a room."
        meters={inner}
        unit={unit}
        color={color}
        onPick={(meters) => onChange({ inner: meters })}
      />
      <p style={{ fontSize: 11, color: color.muted, lineHeight: 1.5, margin: '10px 0 0' }}>
        This sets every room on every floor. To change just one room, select it and use its own wall thickness. A room that is turned or has four free corners
        is built with its outer thickness all round.
      </p>
    </div>
  )
}

// One room's own walls, outside and shared alike (what the 3D view's wall popup sets too)
export function RoomWallThickness({ room, unit, color, onChange }) {
  const outer = outerThickness(room)
  const shared = sharedThickness(room)
  return (
    <div>
      <ThicknessPicker
        name="Wall thickness"
        subject="This room's walls"
        note={`All the walls of ${room.name || 'this room'}.${sameThickness(outer, shared) ? '' : ` Now ${thicknessText(outer, unit)} outside and ${thicknessText(shared, unit)} where it shares a wall.`}`}
        meters={sameThickness(outer, shared) ? outer : null}
        unit={unit}
        color={color}
        onPick={onChange}
      />
    </div>
  )
}
