import { PAINT_FINISHES } from '../../constants/paintFinishes'
import { radius } from '../../theme'
import { choiceButtonStyle } from './uiStyles'

// how each finish is hinted at on its small swatch: light laid over the wall's colour, drawn with gradients (no picture to load). Matt is the colour alone.
const shine = (...stops) => `linear-gradient(115deg, ${stops.join(', ')})`
const dots = (light, dark, size) =>
  `radial-gradient(circle at 30% 30%, rgba(255,255,255,${light}) 0 ${size * 0.16}px, transparent ${size * 0.3}px) 0 0 / ${size}px ${size}px, radial-gradient(circle at 70% 70%, rgba(0,0,0,${dark}) 0 ${size * 0.16}px, transparent ${size * 0.3}px) 0 0 / ${size}px ${size}px`
const HINTS = {
  matt: null,
  satin: shine('rgba(255,255,255,0) 35%', 'rgba(255,255,255,0.22) 55%', 'rgba(255,255,255,0) 75%'),
  gloss: shine('rgba(255,255,255,0) 28%', 'rgba(255,255,255,0.75) 40%', 'rgba(255,255,255,0) 50%', 'rgba(255,255,255,0.3) 62%', 'rgba(255,255,255,0) 72%'),
  metallic: shine('rgba(255,255,255,0.5)', 'rgba(255,255,255,0) 35%', 'rgba(0,0,0,0.14) 68%', 'rgba(255,255,255,0.35)'),
  velvet: 'radial-gradient(ellipse at 50% 0%, rgba(255,255,255,0.32), rgba(255,255,255,0) 72%), linear-gradient(rgba(0,0,0,0), rgba(0,0,0,0.2))',
  sand: dots(0.4, 0.3, 3),
  peel: dots(0.45, 0.3, 6),
  stipple: dots(0.45, 0.25, 11),
}

// a small patch of paint in `hex`, with the finish's look hinted on it
function Swatch({ finishKey, hex }) {
  const hint = HINTS[finishKey ?? 'matt']
  return <span aria-hidden="true" style={{ display: 'block', height: 22, borderRadius: radius.sm, border: '1px solid rgba(0,0,0,0.12)', background: hint ? `${hint}, ${hex}` : hex }} />
}

// The paint finishes (matt, satin, glossy, metallic, velvet, sand, orange peel, stipple) as a row of choices for one side of the walls: each is the wall's colour with its
// look hinted, and a name. Which is on is marked; matt is the usual paint, so it is marked when nothing else is on. (All of that is said in the Help: panel-finishes.)
//   current   the room's paint finish on this side, or null (matt)
//   muted     true when the side has a wall finish (brick, tiles...) instead of paint: no paint finish is marked then
//   onPick    (finish | null) => the finish is chosen (null for matt)
export default function PaintFinishChips({ label, current, muted = false, hex, side, color, onPick }) {
  return (
    <div role="group" aria-label={label} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(88px, 1fr))', gap: 6 }}>
      {[null, ...PAINT_FINISHES].map((finish) => {
        const name = finish?.name ?? 'Matt'
        const on = !muted && (current?.key ?? null) === (finish?.key ?? null)
        return (
          <button
            key={finish?.key ?? 'matt'}
            type="button"
            className="pixel-btn"
            aria-pressed={on}
            aria-label={`${name}, ${side}`}
            onClick={() => onPick(finish)}
            style={{ ...choiceButtonStyle(color, on, 5), display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'stretch', textAlign: 'center', lineHeight: 1.25, fontSize: 11 }}
          >
            <Swatch finishKey={finish?.key} hex={hex} />
            {name}
          </button>
        )
      })}
    </div>
  )
}
