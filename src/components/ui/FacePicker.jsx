import { choiceButtonStyle } from './uiStyles'

// "Inside | Outside | Both": which side of a wall the colour goes on (a wall has two faces, and each is painted on its own)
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
