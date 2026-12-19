import DimensionInput from './DimensionInput'
import { radius } from '../../theme'
import { MAX_STAIR_LENGTH, MAX_STAIR_WIDTH, MAX_TURNED_LENGTH, MIN_STAIR_LENGTH, MIN_STAIR_WIDTH, STAIR_DIRECTIONS, canTurn, reshapeStair, stairTurn } from '../../utils/stairs'

const DIRECTION_LABEL = { n: 'Top of the plan', e: 'Right of the plan', s: 'Bottom of the plan', w: 'Left of the plan' }
const SHAPES = [
  { value: '', label: 'Straight' },
  { value: 'left', label: 'L-shaped, turns left' },
  { value: 'right', label: 'L-shaped, turns right' },
  { value: 'u-left', label: 'U-shaped, comes back on the left' },
  { value: 'u-right', label: 'U-shaped, comes back on the right' },
]

// The stairs in one room: add a stair, say which way it climbs, whether it is straight or turns at a landing,
// and how wide and long it is (drag it in the 2D plan to move it), or take it out. A stair climbs to the floor
// above, where it leaves an opening.
export default function StairsSection({ room, onAdd, onUpdate, onRemove, hasFloorAbove, color, unit, sectionHeader, fieldLabel, inputStyle, secondaryButton }) {
  const stairs = room.stairs ?? []
  const turned = Boolean(room.rotation)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={sectionHeader}>Stairs</div>

      {stairs.map((stair, index) => {
        const turn = stairTurn(stair)
        return (
          <div key={stair.id} style={{ display: 'flex', flexDirection: 'column', gap: 8, background: color.surface, borderRadius: radius.sm, padding: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: color.text }}>Stairs {stairs.length > 1 ? index + 1 : ''}</span>
              <button
                className="pixel-btn"
                aria-label="Remove stairs"
                onClick={() => onRemove(stair.id)}
                style={{ background: 'transparent', border: 'none', color: color.danger, cursor: 'pointer', fontSize: 16, lineHeight: 1, padding: '2px 6px' }}
              >
                ×
              </button>
            </div>

            <div>
              <label style={fieldLabel}>Shape</label>
              <select
                aria-label="Stair shape"
                value={turn ?? ''}
                onChange={(e) => onUpdate(stair.id, reshapeStair(room, stair, e.target.value || null))}
                style={inputStyle}
              >
                {SHAPES.map(({ value, label }) => (
                  <option key={value} value={value} disabled={value !== '' && !canTurn(room, stair, value)}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={fieldLabel}>Climbs toward</label>
              <select value={stair.direction} onChange={(e) => onUpdate(stair.id, { direction: e.target.value })} style={inputStyle}>
                {STAIR_DIRECTIONS.map((direction) => (
                  <option key={direction} value={direction}>
                    {DIRECTION_LABEL[direction]}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div>
                <label style={fieldLabel}>Width ({unit})</label>
                <DimensionInput valueMeters={stair.width} unit={unit} min={MIN_STAIR_WIDTH} max={MAX_STAIR_WIDTH} onCommit={(meters) => onUpdate(stair.id, { width: meters })} style={inputStyle} />
              </div>
              <div>
                <label style={fieldLabel}>{turn ? `Each flight (${unit})` : `Length (${unit})`}</label>
                <DimensionInput
                  valueMeters={stair.length}
                  unit={unit}
                  min={MIN_STAIR_LENGTH}
                  max={turn ? MAX_TURNED_LENGTH : MAX_STAIR_LENGTH}
                  onCommit={(meters) => onUpdate(stair.id, { length: meters })}
                  style={inputStyle}
                />
              </div>
            </div>
          </div>
        )
      })}

      <button className="pixel-btn" onClick={onAdd} disabled={turned} style={{ ...secondaryButton, opacity: turned ? 0.5 : 1, cursor: turned ? 'default' : 'pointer' }}>
        + Add stairs
      </button>

      <div style={{ fontSize: 11, color: color.muted }}>
        {turned
          ? 'Stairs need a room that is not rotated.'
          : hasFloorAbove
            ? 'Drag the stairs in the 2D view to move them. They climb to the floor above, which gets an opening for them.'
            : 'Stairs climb to the floor above — add a floor above to see the opening they make.'}
      </div>
    </div>
  )
}
