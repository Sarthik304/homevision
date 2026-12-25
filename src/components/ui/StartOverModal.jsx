import { useMemo, useState } from 'react'
import Modal from './Modal'
import PlanThumb from './PlanThumb'
import { radius } from '../../theme'
import useHouseStore from '../../store/useHouseStore'
import { TEMPLATE_CARDS, buildTemplate } from '../../constants/templates'
import { areaText } from '../../utils/areas'
import { METERS_PER_FOOT, roundDisplayLength } from '../../utils/units'

// "30 × 40 ft", or the same plot in metres on a metric plan
const plotText = ([w, h], unit) => `${roundDisplayLength(w * METERS_PER_FOOT, unit, 1)} × ${roundDisplayLength(h * METERS_PER_FOOT, unit, 1)} ${unit}`

// Start again from an empty plot, the sample home or a ready-made home. (Designs saved to an account are never touched.)
export default function StartOverModal({ onClose, onSample, onBlank, onTemplate, color }) {
  const [view, setView] = useState('choices') // 'choices' | 'homes'
  const unit = useHouseStore((s) => s.unit)
  const homes = useMemo(() => TEMPLATE_CARDS.map((card) => ({ ...card, rooms: buildTemplate(card.key) })), [])
  const choice = {
    width: '100%',
    minHeight: 64,
    padding: '10px 14px',
    borderRadius: radius.sm,
    border: `1px solid ${color.border}`,
    background: color.surface,
    color: color.text,
    cursor: 'pointer',
    textAlign: 'left',
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  }
  const textButton = { minHeight: 44, width: '100%', marginTop: 6, background: 'transparent', border: 'none', color: color.muted, fontSize: 12, fontWeight: 600, cursor: 'pointer' }

  if (view === 'homes') {
    return (
      <Modal title="Ready-made homes" onClose={onClose} color={color} width={420}>
        <p style={{ fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '0 0 12px' }}>
          Furnished starting points, one for each size of home. Pick one to replace the plan you have open now, then change anything in it.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {homes.map((home) => (
            <button key={home.key} className="pixel-btn" onClick={() => onTemplate(home.key)} style={{ ...choice, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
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
        <button className="pixel-btn" onClick={() => setView('choices')} style={textButton}>
          ← Back
        </button>
      </Modal>
    )
  }

  return (
    <Modal title="Start over" onClose={onClose} color={color} width={360}>
      <p style={{ fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '0 0 12px' }}>
        This replaces the plan you have open now. Designs saved to your account are not touched.
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <button className="pixel-btn" onClick={onBlank} style={choice}>
          <span style={{ fontSize: 13, fontWeight: 700 }}>A blank plan</span>
          <span style={{ fontSize: 12, color: color.muted }}>An empty plot: add your own rooms one by one.</span>
        </button>
        <button className="pixel-btn" onClick={() => setView('homes')} style={choice}>
          <span style={{ fontSize: 13, fontWeight: 700 }}>A ready-made home</span>
          <span style={{ fontSize: 12, color: color.muted }}>A furnished 1, 2, 3 or 4 BHK on a plot of a usual size.</span>
        </button>
        <button className="pixel-btn" onClick={onSample} style={choice}>
          <span style={{ fontSize: 13, fontWeight: 700 }}>The sample home</span>
          <span style={{ fontSize: 12, color: color.muted }}>A three-bedroom home to change as you like.</span>
        </button>
      </div>
      <button className="pixel-btn" onClick={onClose} style={textButton}>
        Cancel
      </button>
    </Modal>
  )
}
