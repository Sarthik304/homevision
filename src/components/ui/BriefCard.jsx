import { useState } from 'react'
import useHouseStore from '../../store/useHouseStore'
import { radius } from '../../theme'
import { BRIEF_QUESTIONS, answeredCount } from '../../utils/brief'
import { openPlanPack, whyNotOpened } from '../../utils/planPack'
import BriefDialog from './BriefDialog'
import CostEstimateDialog from './CostEstimateDialog'
import MeasureChecklist from './MeasureChecklist'
import QuantitiesDialog from './QuantitiesDialog'

// The sidebar's section for handing the plan to an architect: the brief (what you want from the home), the measuring checklist for the
// site, the shopping list and quantities counted from the plan, the cost estimate (from rates the person types in), and the plan pack that puts them with the plan, to print or save as a PDF.
export default function BriefCard({ color, sectionHeader }) {
  const brief = useHouseStore((s) => s.brief)
  const hasRooms = useHouseStore((s) => s.rooms.length > 0)
  const [open, setOpen] = useState(null) // null | 'brief' | 'checklist' | 'quantities' | 'cost'
  const [making, setMaking] = useState(false)
  const [message, setMessage] = useState(null)

  const answered = answeredCount(brief)
  const button = { minHeight: 44, width: '100%', padding: '0 12px', borderRadius: radius.sm, border: `1px solid ${color.border}`, background: color.surface, color: color.text, fontSize: 12, fontWeight: 700, cursor: 'pointer', textAlign: 'left' }

  const makePack = async () => {
    setMaking(true)
    setMessage(null)
    const result = await openPlanPack()
    setMaking(false)
    setMessage(result.ok ? null : whyNotOpened(result.reason))
  }

  return (
    <div data-roomy style={{ marginTop: 20 }}>
      <div style={{ ...sectionHeader, marginBottom: 6 }}>For your architect</div>
      <div style={{ fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '0 0 8px' }}>
        {answered === 0 ? 'Write down what you want from the home, then print the plan with it.' : `Brief: ${answered} of ${BRIEF_QUESTIONS} questions answered.`}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <button className="pixel-btn" onClick={() => setOpen('brief')} style={button}>
          {answered === 0 ? 'Write the brief' : 'Edit the brief'}
        </button>
        <button className="pixel-btn" onClick={() => setOpen('checklist')} style={button}>
          Measuring checklist
        </button>
        <button className="pixel-btn" onClick={() => setOpen('quantities')} disabled={!hasRooms} title="What the plan needs: floor, walls, paint, doors, windows and every piece of furniture, to print or open in a spreadsheet" style={{ ...button, opacity: hasRooms ? 1 : 0.5 }}>
          Shopping list and quantities
        </button>
        <button className="pixel-btn" onClick={() => setOpen('cost')} disabled={!hasRooms} title="A rough cost range, room by room, from rates you type in: indicative only, not a quote" style={{ ...button, opacity: hasRooms ? 1 : 0.5 }}>
          Cost estimate
        </button>
        <button className="pixel-btn" onClick={makePack} disabled={making || !hasRooms} title="The plan, the brief and the checklist on pages to print, or save as a PDF" style={{ ...button, borderColor: color.brand, background: color.brandTint, color: color.brand, opacity: hasRooms ? 1 : 0.5 }}>
          {making ? 'Making your pack…' : 'Plan pack for my architect'}
        </button>
      </div>
      {message && (
        <div role="alert" style={{ fontSize: 12, color: color.danger, lineHeight: 1.4, marginTop: 6 }}>
          {message}
        </div>
      )}
      {open === 'brief' && <BriefDialog onClose={() => setOpen(null)} color={color} />}
      {open === 'checklist' && <MeasureChecklist onClose={() => setOpen(null)} color={color} />}
      {open === 'quantities' && <QuantitiesDialog onClose={() => setOpen(null)} color={color} />}
      {open === 'cost' && <CostEstimateDialog onClose={() => setOpen(null)} color={color} />}
    </div>
  )
}
