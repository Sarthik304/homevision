import { useId, useState } from 'react'
import useHouseStore from '../../store/useHouseStore'
import useColumnStore from '../../store/useColumnStore'
import { radius } from '../../theme'
import { getWallKeys } from '../../constants/lshape'
import { boundaryWallName } from '../../utils/wallHeight'
import {
  COLUMN_PRESETS,
  LOAD_BEARING_LABEL,
  LOAD_BEARING_NOTE,
  MAX_COLUMNS,
  MAX_COLUMN_SIZE,
  MIN_COLUMN_SIZE,
  SHORT_LOAD_BEARING_NOTE,
  columnSize,
  isBoundaryLoadBearing,
  isRoundColumn,
  markedWalls,
  presetLabel,
  sameSize,
  sharedNote,
  sizeText,
} from '../../utils/structure'
import DimensionInput from './DimensionInput'
import { PositionGrid } from './PositionFields'
import { choiceButtonStyle } from './uiStyles'

const boxStyle = { width: 20, height: 20, margin: 0, flexShrink: 0 }

// The "Load-bearing — do not move" tick of one wall, with a line saying what it is (a note, not an engineering check). `name` is what a screen
// reader calls the wall ("Top wall"); `note` is anything more to say about this wall (that a neighbour's wall is marked with it). `compact`, for
// the narrow popup in the 3D view, uses a shorter line.
export function LoadBearingToggle({ name, marked, onChange, color, note = '', compact = false }) {
  const id = useId()
  const noteId = useId()
  return (
    <div data-roomy data-load-bearing style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <label htmlFor={id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: compact ? 12 : 13, fontWeight: marked ? 700 : 500, color: marked ? color.brand : color.text, cursor: 'pointer' }}>
        <input id={id} type="checkbox" checked={marked} aria-label={`${name}: ${LOAD_BEARING_LABEL}`} aria-describedby={noteId} onChange={(e) => onChange(e.target.checked)} style={{ ...boxStyle, accentColor: color.brand }} />
        {LOAD_BEARING_LABEL}
      </label>
      <div id={noteId} style={{ fontSize: 11, color: color.muted, lineHeight: 1.4 }}>
        {compact ? SHORT_LOAD_BEARING_NOTE : LOAD_BEARING_NOTE}
        {note ? ` ${note}` : ''}
      </div>
    </div>
  )
}

// The Walls card's part: a tick for each wall of the room that is there, each saying which wall it is for. A wall two rooms share is one wall, so it
// is marked in both (`partnersOf(key)` says which rooms share it).
export function RoomLoadBearing({ room, color, onChange, partnersOf }) {
  const noteId = useId()
  const sides = getWallKeys(room).filter((key) => room.walls?.[key])
  if (sides.length === 0) return null
  const shared = sides.filter((key) => isBoundaryLoadBearing(room, key) && partnersOf(key).length > 0)
  return (
    <div data-roomy data-room-load-bearing>
      <div style={{ fontSize: 12, color: color.muted, marginBottom: 6 }}>{LOAD_BEARING_LABEL}</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        {sides.map((key) => {
          const marked = isBoundaryLoadBearing(room, key)
          return (
            <label key={key} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: marked ? 700 : 500, color: marked ? color.brand : color.text, cursor: 'pointer' }}>
              <input type="checkbox" checked={marked} aria-label={`${boundaryWallName(key)}: ${LOAD_BEARING_LABEL}`} aria-describedby={noteId} onChange={(e) => onChange(key, e.target.checked)} style={{ ...boxStyle, accentColor: color.brand }} />
              {boundaryWallName(key)}
            </label>
          )
        })}
      </div>
      <div id={noteId} style={{ fontSize: 11, color: color.muted, lineHeight: 1.4, marginTop: 6 }}>
        {LOAD_BEARING_NOTE}
        {shared.map((key) => ` ${boundaryWallName(key)}: ${sharedNote(partnersOf(key))}`).join('')}
      </div>
    </div>
  )
}

const cardStyle = (color, selected) => ({
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  background: color.bg,
  border: `1.5px solid ${selected ? color.brand : color.border}`,
  borderRadius: radius.sm,
  padding: 8,
})

const smallButton = (color, extra = {}) => ({
  background: color.bg,
  border: `1px solid ${color.border}`,
  borderRadius: radius.sm,
  color: color.text,
  cursor: 'pointer',
  fontSize: 11,
  fontWeight: 600,
  padding: '6px 8px',
  ...extra,
})

// one column: a line to pick it by, and, while it is picked, its sizes and where it stands
function ColumnCard({ room, column, number, selected, unit, color, fieldLabel, inputStyle, onSelect, onChange, onCopy, onDelete }) {
  const name = `Column ${number}`
  const size = columnSize(column)
  const round = isRoundColumn(column)
  const half = size / 2
  return (
    <div data-roomy data-column={column.id} style={cardStyle(color, selected)}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <button type="button" onClick={onSelect} aria-pressed={selected} aria-label={`${name}, ${sizeText(size, unit)} ${round ? 'round' : 'square'}${selected ? ', picked' : ': pick it'}`} style={{ flex: 1, textAlign: 'left', background: 'transparent', border: 'none', color: selected ? color.brand : color.text, cursor: 'pointer', fontSize: 12, fontWeight: selected ? 700 : 500, padding: '4px 2px' }}>
          {name} · {sizeText(size, unit)} {round ? 'round' : 'square'}
        </button>
        <button type="button" onClick={onCopy} aria-label={`Copy ${name}`} title="Copy this column" style={smallButton(color)}>
          Copy
        </button>
        <button type="button" onClick={onDelete} aria-label={`Delete ${name}`} title="Delete this column" style={smallButton(color, { color: color.danger })}>
          Delete
        </button>
      </div>

      {selected && (
        <>
          <div role="group" aria-label={`${name}: usual sizes`} style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
            {COLUMN_PRESETS.map((preset) => {
              const active = sameSize(preset.meters, size)
              return (
                <button key={preset.key} type="button" className="pixel-btn" aria-pressed={active} onClick={() => onChange({ size: preset.meters })} style={choiceButtonStyle(color, active, '6px 4px')}>
                  {presetLabel(preset, unit)}
                </button>
              )
            })}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <label style={{ fontSize: 12, color: color.muted, flexShrink: 0 }}>Size ({unit})</label>
            <DimensionInput
              label={`${name}: exact size in ${unit}`}
              valueMeters={size}
              unit={unit}
              min={MIN_COLUMN_SIZE}
              max={MAX_COLUMN_SIZE}
              step={unit === 'm' ? 0.01 : 0.5}
              decimals={unit === 'm' ? 2 : 1}
              onCommit={(meters) => onChange({ size: meters })}
              style={{ ...inputStyle, flex: 1, minWidth: 0, padding: '6px 8px', fontSize: 12 }}
            />
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: color.text, cursor: 'pointer' }}>
            <input type="checkbox" checked={round} aria-label={`${name}: round`} onChange={(e) => onChange({ round: e.target.checked })} style={{ ...boxStyle, accentColor: color.brand }} />
            Round (a circle, not a square)
          </label>

          <PositionGrid
            fields={[
              { key: 'x', label: 'From left wall', aria: `${name}: distance from the left wall`, value: column.x, min: Math.min(half, room.width / 2), max: Math.max(room.width - half, room.width / 2) },
              { key: 'y', label: 'From top wall', aria: `${name}: distance from the top wall`, value: column.y, min: Math.min(half, room.height / 2), max: Math.max(room.height - half, room.height / 2) },
            ]}
            unit={unit}
            disabled={false}
            onCommit={(key, meters) => onChange({ [key]: meters })}
            color={color}
            fieldLabel={fieldLabel}
            inputStyle={inputStyle}
          />
          <div style={{ fontSize: 11, color: color.muted, lineHeight: 1.4 }}>Measured to the middle of the column and kept inside the room. You can also drag it on the plan.</div>
        </>
      )}
    </div>
  )
}

// The room's "Structure" part: columns (add one, pick it, size it, say where it stands, copy it, delete it) and a line about the walls marked
// load-bearing. Everything is kept with the room, so it goes wherever the plan goes.
export function RoomStructure({ room, unit, color, fieldLabel, inputStyle, secondaryButton }) {
  const selectedColumnId = useColumnStore((s) => s.selectedColumnId)
  const select = useColumnStore((s) => s.selectColumn)
  const [message, setMessage] = useState('')
  const columns = room.columns ?? []
  const full = columns.length >= MAX_COLUMNS
  const marked = markedWalls(room)
  const store = () => useHouseStore.getState()

  const add = () => {
    const id = store().addColumn(room.id)
    if (id) {
      select(id)
      setMessage(`Column ${(store().rooms.find((r) => r.id === room.id)?.columns ?? []).length} added and picked. Drag it on the plan, or type where it stands.`)
    }
  }
  const copy = (column, number) => {
    const id = store().duplicateColumn(room.id, column.id)
    if (id) {
      select(id)
      setMessage(`Column ${number} copied.`)
    }
  }
  const remove = (column, number) => {
    store().removeColumn(room.id, column.id)
    if (selectedColumnId === column.id) select(null)
    setMessage(`Column ${number} deleted.`)
  }

  return (
    <div data-room-structure style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ fontSize: 11, color: color.muted, lineHeight: 1.4 }}>
        A column is a post that holds up the floor above. It is drawn on the plan and built in 3D up to the ceiling. To note that a wall holds the building up, tick “{LOAD_BEARING_LABEL}” on the wall.
      </div>

      <button type="button" className="pixel-btn" data-roomy disabled={full} onClick={add} style={{ ...secondaryButton, ...(full ? { opacity: 0.5, cursor: 'default' } : null) }}>
        + Add a column
      </button>
      {full && <div style={{ fontSize: 11, color: color.muted }}>This room has {MAX_COLUMNS} columns, the most one room can hold.</div>}

      {columns.map((column, index) => (
        <ColumnCard
          key={column.id}
          room={room}
          column={column}
          number={index + 1}
          selected={selectedColumnId === column.id}
          unit={unit}
          color={color}
          fieldLabel={fieldLabel}
          inputStyle={inputStyle}
          onSelect={() => select(selectedColumnId === column.id ? null : column.id)}
          onChange={(patch) => store().updateColumn(room.id, column.id, patch)}
          onCopy={() => copy(column, index + 1)}
          onDelete={() => remove(column, index + 1)}
        />
      ))}

      <div aria-live="polite" style={{ fontSize: 11, color: color.muted, lineHeight: 1.4, minHeight: message ? undefined : 0 }}>
        {message}
      </div>

      <div style={{ fontSize: 11, color: color.muted, lineHeight: 1.4 }}>
        {marked.length > 0 ? `Marked load-bearing in this room: ${marked.map((wall) => wall.name).join(', ')}. ` : 'No wall in this room is marked load-bearing. '}
        {LOAD_BEARING_NOTE}
      </div>
    </div>
  )
}
