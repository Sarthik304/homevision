import { radius } from '../../theme'
import { formatLength } from '../../utils/units'

// furniture presets as little catalogue cards (colour swatch, name, footprint) instead of bare
// "+ Name" buttons — shared by the sidebar and the 3D view's double-click-the-floor picker
export default function FurnitureCatalog({ presets, onAdd, color, unit }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
      {presets.map((preset) => (
        <button
          key={preset.type}
          className="pixel-btn"
          onClick={() => onAdd(preset)}
          aria-label={`Add ${preset.label}`}
          title={`Add ${preset.label}`}
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: 4,
            padding: 8,
            borderRadius: radius.md,
            border: `1px solid ${color.border}`,
            background: color.bg,
            color: color.text,
            cursor: 'pointer',
            textAlign: 'left',
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: 6, width: '100%' }}>
            <span
              style={{
                width: 18,
                height: 18,
                borderRadius: radius.sm,
                background: preset.color,
                border: `1px solid ${color.border}`,
                flexShrink: 0,
              }}
            />
            <span style={{ fontSize: 12, fontWeight: 700 }}>{preset.label}</span>
          </span>
          <span style={{ fontSize: 10, color: color.muted }}>
            {formatLength(preset.width, unit)} × {formatLength(preset.depth, unit)}
          </span>
        </button>
      ))}
    </div>
  )
}
