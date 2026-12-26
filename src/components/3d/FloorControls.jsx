import { useId } from 'react'
import { radius } from '../../theme'
import { levelName } from '../../constants/levels'
import { MAX_SPREAD, SPREAD_STEP, spreadWords } from '../../utils/floorSpread'
import { formatLength } from '../../utils/units'

const pill = (color) => ({ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 4, maxWidth: '100%', boxSizing: 'border-box', background: color.bg, border: `1.5px solid ${color.text}`, borderRadius: radius.pill })
const chip = (color, active) => ({ padding: '4px 10px', borderRadius: radius.pill, border: 'none', background: active ? color.brand : 'transparent', color: active ? color.onBrand : color.text, cursor: 'pointer', fontSize: 11, fontWeight: 700 })

// What to show of a house with more than one floor, over the 3D view, in two pills:
//   Show: All, or up to a floor (so the ones below can be seen into), and, once a floor is picked, "Just this floor" for that one alone
//   Spread: lifts the floors apart so each can be seen on its own, named beside it (0, all the way left, is the floors together)
// Only ever a way of looking: nothing here changes the plan. `viewUpTo` is null for all floors, else the top floor on show.
export default function FloorControls({ levels, viewUpTo, onViewUpTo, only, onOnly, spread, onSpread, canSpread, unit, color }) {
  const spreadId = useId()
  const shown = canSpread ? spread : 0 // (with one floor on show there is nothing to spread, and the slider says so)
  const apart = shown > 0
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6, maxWidth: '100%', pointerEvents: 'auto' }}>
      <div data-roomy style={{ ...pill(color), padding: 3 }}>
        <span style={{ fontSize: 11, color: color.muted, padding: '0 6px' }}>Show</span>
        {[null, ...Array.from({ length: levels }, (_, level) => level)].map((level) => {
          const active = level === null ? viewUpTo === null : viewUpTo === level
          return (
            <button
              key={level ?? 'all'}
              className="pixel-btn"
              aria-pressed={active}
              title={level === null ? 'Show every floor' : only ? `Show just the ${levelName(level).toLowerCase()}` : `Show floors up to the ${levelName(level).toLowerCase()}, so you can see into the ones below`}
              onClick={() => onViewUpTo(level)}
              style={chip(color, active)}
            >
              {level === null ? 'All' : levelName(level)}
            </button>
          )
        })}
        {viewUpTo !== null && (
          <button
            className="pixel-btn"
            aria-pressed={only}
            title="Show only the floor you picked, with none of the floors below it"
            onClick={() => onOnly(!only)}
            style={{ ...chip(color, only), border: `1px solid ${only ? color.brand : color.border}` }}
          >
            Just this floor
          </button>
        )}
      </div>
      <div data-roomy style={{ ...pill(color), flexWrap: 'nowrap', gap: 8, minHeight: 34, padding: '2px 14px' }}>
        <label htmlFor={spreadId} style={{ fontSize: 11, fontWeight: 700, color: canSpread ? color.muted : color.border }}>
          Spread
        </label>
        <input
          id={spreadId}
          type="range"
          min={0}
          max={MAX_SPREAD}
          step={SPREAD_STEP}
          value={shown}
          disabled={!canSpread}
          onChange={(event) => onSpread(Number(event.target.value))}
          aria-valuetext={spreadWords(shown, formatLength(shown, unit))}
          title={canSpread ? 'Lift the floors apart so you can see each one, with its name beside it. Slide back to the left to put them together.' : 'Show two or more floors to spread them apart'}
          style={{ flex: '1 1 110px', width: 110, minWidth: 70, accentColor: color.brand, cursor: canSpread ? 'pointer' : 'default' }}
        />
        <span data-spread-words style={{ fontSize: 11, color: apart ? color.text : color.muted, fontWeight: apart ? 700 : 400, minWidth: 70, whiteSpace: 'nowrap' }}>
          {spreadWords(shown, formatLength(shown, unit))}
        </span>
      </div>
    </div>
  )
}
