import { useId } from 'react'
import { radius } from '../../theme'
import { WALL_HEIGHT } from '../../constants/levels'
import { CUT_STEP, MIN_CUT_HEIGHT } from '../../utils/cutaway'
import { formatLength } from '../../utils/units'

// The "Walls" slider over the 3D view: slide left to lower the walls so the whole inside of the house shows from above,
// like a dollhouse; all the way right is full-height walls again. `cutHeight` is metres above each floor, or null for full walls.
export default function WallCutSlider({ cutHeight, unit, onChange, color }) {
  const id = useId()
  const cut = cutHeight !== null && cutHeight !== undefined
  const shown = cut ? `${formatLength(cutHeight, unit)} high` : 'Full height'
  return (
    <div
      style={{ display: 'flex', alignItems: 'center', gap: 8, maxWidth: '100%', minHeight: 34, boxSizing: 'border-box', background: color.bg, border: `1.5px solid ${color.text}`, borderRadius: radius.pill, padding: '2px 14px' }}
    >
      <label htmlFor={id} style={{ fontSize: 11, fontWeight: 700, color: color.muted }}>
        Walls
      </label>
      <input
        id={id}
        type="range"
        min={MIN_CUT_HEIGHT}
        max={WALL_HEIGHT}
        step={CUT_STEP}
        value={cut ? cutHeight : WALL_HEIGHT}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-valuetext={cut ? `${formatLength(cutHeight, unit)} above the floor` : shown}
        title="Lower the walls to see into the house from above, like a dollhouse. Slide all the way right for full-height walls."
        style={{ flex: '1 1 150px', width: 150, minWidth: 80, accentColor: color.brand, cursor: 'pointer' }}
      />
      <span data-wall-height style={{ fontSize: 11, color: cut ? color.text : color.muted, fontWeight: cut ? 700 : 400, minWidth: 66, whiteSpace: 'nowrap' }}>
        {shown}
      </span>
    </div>
  )
}
