import { useEffect, useRef, useState } from 'react'
import useHouseStore from '../../store/useHouseStore'
import useGridStore from '../../store/useGridStore'
import { MAX_COORD } from '../../utils/sanitizeRooms'
import { isOutside, pieceRange } from '../../utils/furnitureOutside'
import { gridStepMetres } from '../../utils/snapGrid'
import { nudgeSteps } from '../../utils/nudge'
import { parseTypedLength, showPosition } from '../../utils/typedLength'

// Fields to type where a room or a piece of furniture sits, in the plan's own unit. Unlike the size fields, a position is only put in
// when it is finished: Enter or leaving the field (Tab, a click elsewhere) sets it, Escape puts the old one back, and ↑ / ↓ in the
// field move it a small step (Shift: a bigger one) straight away — the same steps as the arrow keys on the plan.

export function PositionInput({ label, valueMeters, unit, min, max, step, bigStep, disabled = false, invalidColor, onCommit, style }) {
  const [text, setText] = useState(() => showPosition(valueMeters, unit))
  const [focused, setFocused] = useState(false)
  const [invalid, setInvalid] = useState(false)
  const justFocused = useRef(false)

  useEffect(() => {
    if (!focused) setText(showPosition(valueMeters, unit))
  }, [valueMeters, unit, focused])

  // puts a number in, kept to what is allowed (the field shows what was kept)
  const settle = (meters) => {
    const kept = Math.min(max, Math.max(min, meters))
    setInvalid(false)
    setText(showPosition(kept, unit))
    if (Math.abs(kept - valueMeters) > 1e-9) onCommit(kept)
  }

  const finish = ({ keepFocus }) => {
    const meters = parseTypedLength(text, unit)
    if (meters === null) {
      if (keepFocus && text.trim() !== showPosition(valueMeters, unit)) setInvalid(true) // (stays put, marked, so it can be put right)
      else setText(showPosition(valueMeters, unit))
      return
    }
    settle(meters)
  }

  const onKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      finish({ keepFocus: true })
      e.target.select()
    } else if (e.key === 'Escape') {
      e.stopPropagation() // (the plan behind must not take it as "let go of what is selected")
      if (text !== showPosition(valueMeters, unit) || invalid) {
        setText(showPosition(valueMeters, unit))
        setInvalid(false)
        e.target.select()
      } else {
        e.target.blur()
      }
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      const here = parseTypedLength(text, unit) ?? valueMeters
      settle(here + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? bigStep : step))
      e.target.select()
    }
  }

  return (
    <input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      spellCheck={false}
      aria-label={label}
      aria-invalid={invalid || undefined}
      title={invalid ? 'Type a number, like 12 or 12.5' : undefined}
      disabled={disabled}
      value={text}
      onChange={(e) => {
        setText(e.target.value)
        setInvalid(false)
      }}
      onFocus={(e) => {
        setFocused(true)
        justFocused.current = true
        e.target.select()
      }}
      onMouseUp={(e) => {
        if (justFocused.current) e.preventDefault() // (a click that focuses the field keeps its text selected)
        justFocused.current = false
      }}
      onBlur={() => {
        finish({ keepFocus: false })
        setFocused(false)
      }}
      onKeyDown={onKeyDown}
      style={{ ...style, ...(invalid ? { borderColor: invalidColor } : null), ...(disabled ? { opacity: 0.55 } : null) }}
    />
  )
}

// two position fields side by side. `fields` is [{ key, label, aria, value, min, max }] in metres; `onCommit(key, metres)`.
export function PositionGrid({ fields, unit, disabled, stacked = false, onCommit, color, fieldLabel, inputStyle }) {
  const gridOn = useGridStore((s) => s.on)
  const gridStep = useGridStore((s) => s.step)
  const { small, big } = nudgeSteps(unit, gridOn ? gridStepMetres(unit, gridStep) : null)
  return (
    <div style={{ display: 'grid', gridTemplateColumns: stacked ? '1fr' : '1fr 1fr', gap: 8 }}>
      {fields.map((field) => (
        <div key={field.key}>
          <label style={fieldLabel}>
            {field.label} ({unit})
          </label>
          <PositionInput
            label={field.aria}
            valueMeters={field.value}
            unit={unit}
            min={field.min}
            max={field.max}
            step={small}
            bigStep={big}
            disabled={disabled}
            invalidColor={color.danger}
            onCommit={(meters) => onCommit(field.key, meters)}
            style={inputStyle}
          />
        </div>
      ))}
    </div>
  )
}

// where a room sits on the plan: its top-left corner, measured from the plan's own top-left. Typing a new place moves the room
// (and its doorways with it, as dragging does); a locked room says so and keeps still.
export function RoomPositionFields({ room, unit, color, fieldLabel, inputStyle }) {
  const { moveRoomsTo } = useHouseStore.getState()
  return (
    <div>
      <PositionGrid
        fields={[
          { key: 'x', label: 'Left', aria: 'Room position from the left', value: room.x, min: -MAX_COORD, max: MAX_COORD },
          { key: 'y', label: 'Top', aria: 'Room position from the top', value: room.y, min: -MAX_COORD, max: MAX_COORD },
        ]}
        unit={unit}
        disabled={room.locked === true}
        onCommit={(key, meters) => {
          const now = useHouseStore.getState().rooms.find((r) => r.id === room.id) ?? room // (where it is this moment, not when this was drawn)
          moveRoomsTo([{ id: room.id, x: key === 'x' ? meters : now.x, y: key === 'y' ? meters : now.y }])
        }}
        color={color}
        fieldLabel={fieldLabel}
        inputStyle={inputStyle}
      />
      <div style={{ fontSize: 11, color: color.muted, marginTop: 6, lineHeight: 1.4 }}>
        {room.locked
          ? 'Locked: unlock this room to move it.'
          : 'Where the room’s top-left corner sits on the plan. Type a number and press Enter, or use the arrow keys on the plan.'}
      </div>
    </div>
  )
}

// where a piece of furniture stands in its room: how far its top-left corner is from the room's left and top walls, kept inside the room
export function FurniturePositionFields({ item, room, unit, color, fieldLabel, inputStyle, onChange }) {
  const range = pieceRange(item.type, room, item.width, item.depth) // (a car or a tree may stand outside the room: a number below zero is past its wall)
  return (
    <div>
      <PositionGrid
        fields={[
          { key: 'x', label: 'From left wall', aria: 'Distance from the left wall', value: item.x, min: range.minX, max: range.maxX },
          { key: 'y', label: 'From top wall', aria: 'Distance from the top wall', value: item.y, min: range.minY, max: range.maxY },
        ]}
        unit={unit}
        disabled={false}
        stacked // (the pop-up is narrow)
        onCommit={(key, meters) => onChange({ [key]: meters })}
        color={color}
        fieldLabel={fieldLabel}
        inputStyle={inputStyle}
      />
      <div style={{ fontSize: 11, color: color.muted, marginTop: 4, lineHeight: 1.35 }}>
        {isOutside(item.type) ? 'Can stand outside the room: a number below zero is past its wall.' : 'Kept inside the room.'}
      </div>
    </div>
  )
}
