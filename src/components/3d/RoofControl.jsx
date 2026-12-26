import { radius } from '../../theme'
import { ROOF_MODES } from '../../constants/roof'

// The "Roof" choice over the 3D view: Off (look into the house from above), Flat roof, or Terrace. Sits with the Walls slider, in
// the same pill shape, and works the same way on a touch screen (44 px buttons, from `data-roomy`, see index.css). `note` is a
// line of words under it, for when a roof is chosen but not showing (the walls are lowered, or only some floors are shown).
export default function RoofControl({ mode, onChange, note = null, color }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 4, maxWidth: '100%' }}>
      <div
        role="group"
        aria-label="Roof"
        data-roomy // (44 px buttons on a touch screen)
        style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 4, maxWidth: '100%', minHeight: 34, boxSizing: 'border-box', background: color.bg, border: `1.5px solid ${color.text}`, borderRadius: radius.pill, padding: '2px 4px 2px 14px' }}
      >
        <span style={{ fontSize: 11, fontWeight: 700, color: color.muted, marginRight: 4 }}>Roof</span>
        {ROOF_MODES.map(({ key, label, title }) => {
          const active = mode === key
          return (
            <button
              key={key}
              type="button"
              className="pixel-btn"
              aria-pressed={active}
              title={title}
              onClick={() => onChange(key)}
              style={{ padding: '4px 10px', borderRadius: radius.pill, border: 'none', background: active ? color.brand : 'transparent', color: active ? color.onBrand : color.text, cursor: 'pointer', fontSize: 11, fontWeight: 700 }}
            >
              {label}
            </button>
          )
        })}
      </div>
      {note && (
        <div role="status" style={{ maxWidth: '100%', boxSizing: 'border-box', background: color.bg, border: `1px solid ${color.border}`, borderRadius: radius.md, padding: '3px 10px', fontSize: 11, lineHeight: 1.35, color: color.muted }}>
          {note}
        </div>
      )}
    </div>
  )
}
