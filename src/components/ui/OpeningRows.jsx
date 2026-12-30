import DimensionInput from './DimensionInput'
import useIsTouchScreen from '../../hooks/useIsTouchScreen'
import { radius } from '../../theme'
import { flexRow, textInputStyle } from './uiStyles'
import { DEFAULT_SILL, isDoorless, presetText } from '../../constants/openings'

// The rows of doors, windows and pictures on a wall, as they appear both in the sidebar and in the 3D view's wall popup.

const dimensionInputStyle = (color, width, grow, minHeight) => ({
  ...(minHeight ? { minHeight } : {}),
  width,
  padding: '4px 6px',
  fontSize: 12,
  border: `1px solid ${color.borderInput}`,
  borderRadius: radius.sm,
  background: color.bg,
  color: color.text,
  ...(grow ? { flex: 1 } : {}),
})

// Which kind of door or window the next "+ Add" puts in, each named with the size it usually is in the plan's unit
// ("Main door · 3.5 ft"). `tall` writes a window's height too. `compact`, for a narrow popup, gives just the names (the
// size is there on the row once one is added).
export function PresetPicker({ presets, value, onChange, label, tall = false, compact = false, color, unit }) {
  const touch = useIsTouchScreen()
  const style = { ...textInputStyle(color), ...(compact ? { fontSize: 12, padding: '6px 4px' } : {}), ...(touch ? { minHeight: 44 } : {}) }
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} style={style}>
      {presets.map((p) => (
        <option key={p.key} value={p.key}>
          {compact ? p.label : presetText(p, unit, tall)}
        </option>
      ))}
    </select>
  )
}

// the shared look of one item row (a picture, door or window)
export function ItemCard({ color, children }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12, background: color.surface, borderRadius: radius.sm, padding: '6px 8px' }}>
      {children}
    </div>
  )
}

// a small "W" / "H" / "Off floor" caption followed by its dimension field (named `name` to a screen reader, else by its caption)
export function DimensionField({ caption, name = caption, valueMeters, min, max, width, grow = false, minHeight, onCommit, color, unit }) {
  return (
    <>
      <span style={{ color: color.muted, fontSize: 11 }}>{caption}</span>
      <DimensionInput label={name} valueMeters={valueMeters} unit={unit} min={min} max={max} onCommit={onCommit} style={dimensionInputStyle(color, width, grow, minHeight)} />
    </>
  )
}

export function RemoveItemButton({ label, onClick, color }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      style={{ marginLeft: 'auto', background: 'transparent', border: 'none', color: color.danger, cursor: 'pointer', fontSize: 14, lineHeight: 1, padding: '2px 4px', minWidth: 28, minHeight: 28 }}
    >
      ×
    </button>
  )
}

// where along the wall the item sits
export function OffsetSlider({ item, onUpdate, color }) {
  return (
    <div style={flexRow}>
      <span style={{ color: color.muted, fontSize: 10 }}>Start</span>
      <input
        type="range"
        aria-label="Position along the wall"
        min={0}
        max={1}
        step={0.01}
        value={item.offset}
        onChange={(e) => onUpdate(item.id, { offset: parseFloat(e.target.value) })}
        style={{ flex: 1, accentColor: color.brand, height: 24 }}
      />
      <span style={{ color: color.muted, fontSize: 10 }}>End</span>
    </div>
  )
}

// One door or window already cut into a wall: its width (and height and sill, when `minHeight` is given: windows), a remove button,
// for a door whether it opens the other way (`flippable`), and where along the wall it is. The sidebar names the wall
// it is on (`title`) and shows the unit; the 3D view's popup is for one wall and is tighter (`compact`).
export function OpeningItemRow({ item, title = null, label = null, onUpdate, onRemove, minWidth, minHeight, flippable, showPosition = false, compact = false, removeLabel, color, unit }) {
  const touch = useIsTouchScreen()
  const field = { color, unit, width: compact ? 44 : 48 }
  return (
    <ItemCard color={color}>
      {title == null && label && <span style={{ color: color.muted, fontSize: 11 }}>{label}</span>}
      {title != null && (
        <div style={flexRow}>
          <span style={{ flex: 1, color: color.text }}>{title}</span>
          <RemoveItemButton label={removeLabel} onClick={() => onRemove(item.id)} color={color} />
        </div>
      )}
      <div style={flexRow}>
        <DimensionField {...field} caption="W" name="Width" grow={title == null && !compact} min={minWidth} valueMeters={item.width} onCommit={(meters) => onUpdate(item.id, { width: meters })} />
        {minHeight != null && (
          <DimensionField {...field} caption="H" name="Height" min={minHeight} valueMeters={item.height} onCommit={(meters) => onUpdate(item.id, { height: meters })} />
        )}
        {!compact && <span style={{ color: color.muted }}>{unit}</span>}
        {title == null && <RemoveItemButton label={removeLabel} onClick={() => onRemove(item.id)} color={color} />}
      </div>

      {minHeight != null && (
        <div style={flexRow}>
          <DimensionField {...field} minHeight={touch ? 44 : undefined} caption="Sill" name="Sill height" min={0} valueMeters={item.sill ?? DEFAULT_SILL} onCommit={(meters) => onUpdate(item.id, { sill: meters })} />
          <span style={{ color: color.muted, fontSize: 11 }}>{unit} up from the floor</span>
        </div>
      )}

      {flippable && !isDoorless(item) && (
        <label style={{ ...flexRow, color: color.muted, fontSize: 11, cursor: 'pointer' }}>
          <input type="checkbox" checked={Boolean(item.flip)} onChange={(e) => onUpdate(item.id, { flip: e.target.checked })} style={{ accentColor: color.brand, width: 18, height: 18 }} />
          Opens the other way
        </label>
      )}

      {showPosition && <OffsetSlider item={item} onUpdate={onUpdate} color={color} />}
    </ItemCard>
  )
}
