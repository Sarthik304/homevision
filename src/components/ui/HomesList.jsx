import { useMemo } from 'react'
import PlanThumb from './PlanThumb'
import { startChoiceStyle } from './uiStyles'
import useHouseStore from '../../store/useHouseStore'
import { TEMPLATE_CARDS, buildTemplate } from '../../constants/templates'
import { areaText } from '../../utils/areas'
import { METERS_PER_FOOT, roundDisplayLength } from '../../utils/units'

// "30 × 40 ft", or the same plot in metres on a metric plan
const plotText = ([w, h], unit) => `${roundDisplayLength(w * METERS_PER_FOOT, unit, 1)} × ${roundDisplayLength(h * METERS_PER_FOOT, unit, 1)} ${unit}`

// The ready-made homes as a column of cards: a small drawing of the plan, the plot it is for, its area and its rooms.
// `onPick(key)` is called with the one chosen.
export default function HomesList({ color, onPick }) {
  const unit = useHouseStore((s) => s.unit)
  const homes = useMemo(() => TEMPLATE_CARDS.map((card) => ({ ...card, rooms: buildTemplate(card.key) })), [])
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {homes.map((home) => (
        <button key={home.key} className="pixel-btn" onClick={() => onPick(home.key)} style={{ ...startChoiceStyle(color), flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <PlanThumb rooms={home.rooms} color={color} />
          <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={{ fontSize: 14, fontWeight: 700 }}>{home.title}</span>
            <span style={{ fontSize: 12, color: color.muted }}>For a {plotText(home.plot, unit)} plot</span>
            <span style={{ fontSize: 12, color: color.muted }}>
              {areaText(home.plot[0] * home.plot[1] * METERS_PER_FOOT * METERS_PER_FOOT, unit)} · {home.roomCount} rooms
            </span>
          </span>
        </button>
      ))}
    </div>
  )
}
