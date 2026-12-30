import DimensionInput from './DimensionInput'
import StairStyleFields from './StairStyleFields'
import StairsOutsideControl from './StairsOutsideControl'
import { radius } from '../../theme'
import { standsOutside } from '../../utils/stairsOutside'
import { MAX_STAIR_LENGTH, MAX_STAIR_WIDTH, MAX_TURNED_LENGTH, MIN_STAIR_LENGTH, MIN_STAIR_WIDTH, STAIR_DIRECTIONS, isSpiral, reshapeStair, stairTurn } from '../../utils/stairs'

const DIRECTION_LABEL = { n: 'Top of the plan', e: 'Right of the plan', s: 'Bottom of the plan', w: 'Left of the plan' }
const SHAPES = [
  { value: '', label: 'Straight' },
  { value: 'left', label: 'L-shaped, turns left' },
  { value: 'right', label: 'L-shaped, turns right' },
  { value: 'u-left', label: 'U-shaped, comes back on the left' },
  { value: 'u-right', label: 'U-shaped, comes back on the right' },
  { value: 'winder-left', label: 'L-shaped with winders, turns left' },
  { value: 'winder-right', label: 'L-shaped with winders, turns right' },
  { value: 'half-winder-left', label: 'U-shaped with winders, turns left' },
  { value: 'half-winder-right', label: 'U-shaped with winders, turns right' },
  { value: 'spiral-right', label: 'Spiral, climbs clockwise' },
  { value: 'spiral-left', label: 'Spiral, climbs anticlockwise' },
]

// The stairs of one room: add a stair (inside the room, or outside the house against one of its walls: `onAddOutside(side)` answers
// { ok, message }), say which way it climbs, whether it is straight or turns at a landing, how wide and long it is, and how it looks
// (material, railing, open or solid steps) — drag it in the 2D plan to move it, anywhere — or take it out. A stair climbs to the
// floor above, where a stair inside the house leaves an opening. It belongs to this room: it moves with it.
export default function StairsSection({ room, onAdd, onAddOutside, onUpdate, onRemove, hasFloorAbove, color, unit, sectionHeader, fieldLabel, inputStyle, secondaryButton }) {
  const stairs = room.stairs ?? []

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {sectionHeader && <div style={sectionHeader}>Stairs</div>}

      {stairs.map((stair, index) => {
        const turn = stairTurn(stair)
        const spiral = isSpiral(turn)
        return (
          <div key={stair.id} style={{ display: 'flex', flexDirection: 'column', gap: 8, background: color.surface, borderRadius: radius.sm, padding: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: color.text }}>
                {stairs.length > 1 ? `Stairs ${index + 1}` : 'Stairs'}
                {standsOutside(room, stair) ? ' (outside)' : ''}
              </span>
              <button
                className="pixel-btn"
                aria-label="Remove stairs"
                title="Remove stairs"
                onClick={() => onRemove(stair.id)}
                style={{ background: 'transparent', border: 'none', color: color.danger, cursor: 'pointer', fontSize: 16, lineHeight: 1, padding: '2px 6px', minWidth: 28, minHeight: 28 }}
              >
                ×
              </button>
            </div>

            <div>
              <label style={fieldLabel}>Shape</label>
              <select
                aria-label="Stair shape"
                value={turn ?? ''}
                onChange={(e) => onUpdate(stair.id, reshapeStair(stair, e.target.value || null))}
                style={inputStyle}
              >
                {SHAPES.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={fieldLabel}>{spiral ? 'You step on heading' : 'Climbs toward'}</label>
              <select value={stair.direction} onChange={(e) => onUpdate(stair.id, { direction: e.target.value })} style={inputStyle}>
                {STAIR_DIRECTIONS.map((direction) => (
                  <option key={direction} value={direction}>
                    {DIRECTION_LABEL[direction]}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: spiral ? '1fr' : '1fr 1fr', gap: 8 }}>
              <div>
                <label style={fieldLabel}>{spiral ? `Width of each step (${unit})` : `Width (${unit})`}</label>
                <DimensionInput label="Stair width" valueMeters={stair.width} unit={unit} min={MIN_STAIR_WIDTH} max={MAX_STAIR_WIDTH} onCommit={(meters) => onUpdate(stair.id, { width: meters })} style={inputStyle} />
              </div>
              {!spiral && (
                <div>
                  <label style={fieldLabel}>{turn ? `Each flight (${unit})` : `Length (${unit})`}</label>
                  <DimensionInput
                    label={turn ? 'Length of each flight' : 'Stair length'}
                    valueMeters={stair.length}
                    unit={unit}
                    min={MIN_STAIR_LENGTH}
                    max={turn ? MAX_TURNED_LENGTH : MAX_STAIR_LENGTH}
                    onCommit={(meters) => onUpdate(stair.id, { length: meters })}
                    style={inputStyle}
                  />
                </div>
              )}
            </div>

            <StairStyleFields stair={stair} onChange={(updates) => onUpdate(stair.id, updates)} fieldLabel={fieldLabel} inputStyle={inputStyle} />
          </div>
        )
      })}

      <button className="pixel-btn" onClick={onAdd} style={secondaryButton}>
        + Add stairs
      </button>

      {onAddOutside && <StairsOutsideControl key={room.id} onAdd={onAddOutside} color={color} fieldLabel={fieldLabel} inputStyle={inputStyle} secondaryButton={secondaryButton} />}

      <div style={{ fontSize: 11, color: color.muted, display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span>
          Drag the stairs in the 2D view to move them — into another room, or outside the house, where they settle against the wall. They stay with this room: they move with it, and go if it is removed.
        </span>
        <span>
          {hasFloorAbove
            ? 'Stairs inside the house climb to the floor above, which gets an opening wherever they come up through it.'
            : 'Stairs climb to the floor above — add a floor above to see where they lead.'}
        </span>
      </div>
    </div>
  )
}
