import { choiceButtonStyle, popupCardStyle } from '../ui/uiStyles'
import { gridSteps } from '../../utils/snapGrid'

// the grid as a small picture, for the button that turns it on
export function GridIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <path d="M5.5 1.5v13M10.5 1.5v13M1.5 5.5h13M1.5 10.5h13" />
    </svg>
  )
}

// With the grid on: how fine its steps are. Inches on a plan in feet, yards or inches; centimetres on a plan in metres.
export default function GridOptions({ color, unit, step, onStep }) {
  return (
    <div
      data-roomy // (44 px controls on a touch screen, see index.css)
      className="pixel-shadow"
      role="group"
      aria-label="Grid snap size"
      style={{ ...popupCardStyle(color), padding: 6, display: 'flex', alignItems: 'center', gap: 6, color: color.text, fontSize: 12, whiteSpace: 'nowrap' }}
    >
      <span style={{ fontWeight: 700 }}>Snap to</span>
      {gridSteps(unit).map(({ key, label, spoken }) => (
        <button
          key={key}
          className="pixel-btn"
          aria-pressed={step === key}
          aria-label={`Snap to every ${spoken}`}
          title={`Rooms snap to every ${spoken}`}
          onClick={() => onStep(key)}
          style={{ ...choiceButtonStyle(color, step === key, '6px 8px'), minWidth: 36 }}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
