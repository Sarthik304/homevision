import { choiceButtonStyle } from './uiStyles'

// "Top | Bottom | Both": which side of a wall drawn inside a room the colour goes on (its two sides are painted on their own; a room's own wall is one colour)
export default function FacePicker({ faces, value, onChange, color }) {
  return (
    <div role="radiogroup" aria-label="Side to paint" style={{ display: 'flex', gap: 4 }}>
      {faces.map(({ key, label }) => (
        <button key={key} type="button" role="radio" aria-checked={value === key} className="pixel-btn" onClick={() => onChange(key)} style={{ flex: 1, ...choiceButtonStyle(color, value === key, '5px 0') }}>
          {label}
        </button>
      ))}
    </div>
  )
}
