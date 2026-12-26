import { useState } from 'react'
import { radius } from '../../theme'
import { formatLength } from '../../utils/units'
import { MAX_WALL_HEIGHT, MIN_WALL_HEIGHT, boundaryHeight, boundaryWallName, heightPresets, isLowered, noteFor, sameHeight } from '../../utils/wallHeight'
import { getWallKeys } from '../../constants/lshape'
import DimensionInput from './DimensionInput'
import { choiceButtonStyle } from './uiStyles'

const COMPACT_LABELS = { full: 'Full', half: 'Half', low: 'Low' } // (the sizes are on the title, and in the line above)

// How high one wall is: the usual heights as buttons and an exact one to type, in the unit the plan is shown in. `meters` is the height now
// (the full height unless the wall was lowered), `name` what a screen reader calls the wall ("Top wall"), `note` anything to tell the person
// about this wall (what a lower wall cuts off, or that a neighbour's wall is changed with it). `onChange` gets the new height in metres.
// `compact`, for the narrow popup in the 3D view, gives the buttons shorter names.
export function WallHeightControl({ name, meters, unit, color, onChange, note = '', compact = false }) {
  const [message, setMessage] = useState('')
  const presets = heightPresets(unit)
  const lowered = isLowered(meters)

  const choose = (size, spoken) => {
    onChange(size)
    setMessage(sameHeight(size, meters) ? `${name} is already ${spoken}.` : `${name} is now ${spoken}.`)
  }

  return (
    <div data-roomy style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
        <span style={{ fontSize: compact ? 11 : 12, color: color.muted }}>Height</span>
        <span data-wall-height-now style={{ fontSize: 12, color: lowered ? color.brand : color.muted, fontWeight: lowered ? 700 : 400 }}>
          {lowered ? `${formatLength(meters, unit)} · lowered` : `${formatLength(MAX_WALL_HEIGHT, unit)} · full height`}
        </span>
      </div>
      <div role="group" aria-label={`${name}: usual heights`} style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
        {presets.map(({ key, meters: size, label }) => {
          const active = sameHeight(size, meters)
          const shown = compact ? COMPACT_LABELS[key] : label
          return (
            <button
              key={key}
              type="button"
              className="pixel-btn"
              aria-pressed={active}
              title={label}
              onClick={() => choose(size, key === 'full' ? 'full height' : formatLength(size, unit))}
              style={{ ...choiceButtonStyle(color, active, '6px 4px'), whiteSpace: 'normal', lineHeight: 1.25 }}
            >
              {shown}
            </button>
          )
        })}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <DimensionInput
          label={`${name}: exact height in ${unit}`}
          valueMeters={meters}
          unit={unit}
          min={MIN_WALL_HEIGHT}
          max={MAX_WALL_HEIGHT}
          step={unit === 'm' ? 0.05 : 0.1}
          decimals={2}
          onCommit={onChange}
          style={{ flex: 1, minWidth: 0, padding: '6px 8px', fontSize: 12, border: `1px solid ${color.borderInput}`, borderRadius: radius.sm, background: color.surface, color: color.text, boxSizing: 'border-box' }}
        />
        <span style={{ fontSize: 12, color: color.muted }}>{unit}</span>
      </div>
      <div aria-live="polite" style={{ fontSize: 11, color: color.muted, lineHeight: 1.4 }}>
        {message}
        {message && note ? ' ' : ''}
        {note}
      </div>
    </div>
  )
}

// The Walls card's "Wall height": pick one side of the room and set how high it is. Picking a side here picks it in the plan and the 3D view too
// (it is tinted there), and so does clicking one there: the choice follows. A wall drawn inside the room has its height on its own card.
// `partnersOf(key)` says which other rooms share a side of this room.
export function RoomWallHeights({ room, unit, color, selectedKey, onPick, onSet, partnersOf }) {
  const sides = getWallKeys(room).filter((key) => room.walls[key])
  const side = selectedKey && sides.includes(selectedKey) ? selectedKey : ''
  const lowered = sides.filter((key) => isLowered(boundaryHeight(room, key)))

  return (
    <div data-roomy data-room-wall-heights>
      <label htmlFor={`wall-height-${room.id}`} style={{ fontSize: 12, color: color.muted, display: 'block', marginBottom: 6 }}>
        Wall height
      </label>
      {sides.length === 0 ? (
        <div style={{ fontSize: 11, color: color.muted, lineHeight: 1.4 }}>This room has no walls yet. Switch a side on above to give it one, and you can set how high it is.</div>
      ) : (
        <>
          <select
            id={`wall-height-${room.id}`}
            value={side}
            onChange={(e) => onPick(e.target.value)}
            style={{ width: '100%', padding: '8px 10px', background: color.bg, border: `1px solid ${color.borderInput}`, borderRadius: radius.sm, color: color.text, fontSize: 13, boxSizing: 'border-box', marginBottom: 8 }}
          >
            <option value="" disabled>
              Choose a wall…
            </option>
            {sides.map((key) => (
              <option key={key} value={key}>
                {boundaryWallName(key)}
                {isLowered(boundaryHeight(room, key)) ? ` · ${formatLength(boundaryHeight(room, key), unit)}` : ''}
              </option>
            ))}
          </select>
          {side ? (
            <WallHeightControl
              name={boundaryWallName(side)}
              meters={boundaryHeight(room, side)}
              unit={unit}
              color={color}
              onChange={(meters) => onSet(side, meters)}
              note={noteFor(
                { doors: (room.doors ?? []).filter((d) => d.wall === side), windows: (room.windows ?? []).filter((w) => w.wall === side), pictures: (room.pictures ?? []).filter((p) => p.wall === side) },
                boundaryHeight(room, side),
                partnersOf(side)
              )}
            />
          ) : (
            <div style={{ fontSize: 11, color: color.muted, lineHeight: 1.4 }}>
              Pick a wall here, or click one in the plan or the 3D view, then lower it for a half wall or a counter wall. It is tinted in both views while it is picked.
            </div>
          )}
          {lowered.length > 0 && (
            <div style={{ fontSize: 11, color: color.muted, lineHeight: 1.4, marginTop: 8 }}>
              Lowered in this room: {lowered.map((key) => `${boundaryWallName(key)} ${formatLength(boundaryHeight(room, key), unit)}`).join(', ')}.
            </div>
          )}
        </>
      )}
    </div>
  )
}
