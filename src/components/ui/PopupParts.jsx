import DimensionInput from './DimensionInput'
import { FurniturePositionFields } from './PositionFields'
import { MIN_FURNITURE_SIZE } from '../../utils/furnitureGeometry'
import { mountNote } from '../../utils/furnitureMount'
import { radius } from '../../theme'
import { scrollablePopupStyle } from '../../utils/popupPosition'
import { popupCardStyle, popupFieldLabel, popupInputStyle } from './uiStyles'

// The pieces the small pop-up panels share — the furniture size panel (in 2D and in 3D), the wall
// length panel, the "add furniture" panel, the wall editor — so they look and behave alike.

// a panel placed at (x, y) inside its container, scrolling if it's taller than the space below it
export function PopupCard({ x, y, width, color, zIndex = 20, children }) {
  return (
    <div
      className="pixel-shadow"
      style={{ position: 'absolute', left: x, top: y, width, ...scrollablePopupStyle(y), ...popupCardStyle(color), zIndex }}
    >
      {children}
    </div>
  )
}

// title on the left, close × on the right
export function PopupHeader({ title, onClose, color }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, gap: 6 }}>
      <span style={{ fontSize: 12, fontWeight: 700, color: color.text }}>{title}</span>
      <button
        onClick={onClose}
        aria-label="Close"
        title="Close"
        style={{ background: 'transparent', border: 'none', color: color.muted, cursor: 'pointer', fontSize: 15, lineHeight: 1, padding: '2px 4px' }}
      >
        ×
      </button>
    </div>
  )
}

// width / depth / height / rotation fields, a Duplicate button (when `onDuplicate` is given) and a Delete button for one
// piece of furniture, and a warning when it stands in front of a door; `onChange` receives just the fields that changed. Given the
// `room` it stands in, it also has fields to type where in the room it stands.
export function FurnitureSizeForm({ item, room = null, unit, color, onChange, onDuplicate, onDelete, warning = null }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {[
        ['width', 'Width'],
        ['depth', 'Depth'],
        ['height', 'Height'],
      ].map(([key, label]) => (
        <div key={key}>
          <label style={popupFieldLabel(color)}>
            {label} ({unit})
          </label>
          <DimensionInput
            valueMeters={item[key]}
            unit={unit}
            min={MIN_FURNITURE_SIZE}
            onCommit={(meters) => onChange({ [key]: meters })}
            style={popupInputStyle(color)}
          />
        </div>
      ))}

      {room && <FurniturePositionFields item={item} room={room} unit={unit} color={color} fieldLabel={popupFieldLabel(color)} inputStyle={popupInputStyle(color)} onChange={onChange} />}

      <div>
        <label style={popupFieldLabel(color)}>Rotation (°)</label>
        <input
          type="number"
          step={1}
          value={Math.round(item.rotation ?? 0)}
          onChange={(e) => {
            const deg = Number(e.target.value)
            if (Number.isFinite(deg)) onChange({ rotation: ((deg % 360) + 360) % 360 })
          }}
          style={popupInputStyle(color)}
        />
      </div>

      {mountNote(item.type, item.height, unit) && (
        <div style={{ fontSize: 11, color: color.muted, lineHeight: 1.35 }}>{mountNote(item.type, item.height, unit)}</div>
      )}

      {warning && (
        <div role="status" style={{ fontSize: 11, color: color.danger, lineHeight: 1.35 }}>
          ⚠ {warning} Move or turn it to keep the way clear.
        </div>
      )}

      {onDuplicate && (
        <button
          className="pixel-btn"
          onClick={onDuplicate}
          title="Ctrl/Cmd + D"
          style={{
            padding: '7px 0',
            borderRadius: radius.sm,
            border: `1px solid ${color.border}`,
            background: color.surface,
            color: color.text,
            cursor: 'pointer',
            fontSize: 12,
            fontWeight: 700,
          }}
        >
          Duplicate {item.label}
        </button>
      )}

      <button
        className="pixel-btn"
        onClick={onDelete}
        style={{
          padding: '7px 0',
          borderRadius: radius.sm,
          border: `1px solid ${color.danger}`,
          background: 'transparent',
          color: color.danger,
          cursor: 'pointer',
          fontSize: 12,
          fontWeight: 700,
        }}
      >
        Delete {item.label}
      </button>
    </div>
  )
}
