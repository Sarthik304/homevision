import useHouseStore from '../../store/useHouseStore'
import { radius } from '../../theme'
import { choiceButtonStyle } from './uiStyles'

const CHOICES = [
  { label: 'Up', degrees: 0 },
  { label: 'Right', degrees: 90 },
  { label: 'Down', degrees: 180 },
  { label: 'Left', degrees: 270 },
]

// What the hints about light and the optional Vastu checks say when north has not been set: they need it, so they ask, and never guess
// it. The four buttons set it the way the compass on the plan does (see PlanKey.jsx); the compass also has any other angle. Whatever
// the person picks is north from then on, saved with the plan like the compass's.
export default function SetNorthPrompt({ color, why }) {
  const setNorth = useHouseStore((s) => s.setNorth)
  return (
    <div role="group" aria-label="Set which way north points" style={{ padding: 10, border: `1px solid ${color.border}`, borderRadius: radius.md, background: color.surface, margin: '0 0 12px' }}>
      <p style={{ margin: '0 0 8px', fontSize: 13, color: color.text, lineHeight: 1.5 }}>
        <strong>Set north first.</strong> {why}
      </p>
      <div style={{ fontSize: 12, color: color.muted, margin: '0 0 6px' }}>On your plan, north points…</div>
      <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
        {CHOICES.map(({ label, degrees }) => (
          <button key={label} className="pixel-btn" aria-label={`North points ${label.toLowerCase()}`} onClick={() => setNorth(degrees)} style={{ ...choiceButtonStyle(color, false, '8px 4px'), flex: 1, minHeight: 36 }}>
            {label}
          </button>
        ))}
      </div>
      <div style={{ fontSize: 12, color: color.muted, lineHeight: 1.4 }}>For another angle, use the compass at the top left of the plan (in the 2D view).</div>
    </div>
  )
}
