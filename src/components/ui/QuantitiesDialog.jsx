import { useMemo, useState } from 'react'
import Modal from './Modal'
import useDesignsStore from '../../store/useDesignsStore'
import useHouseStore from '../../store/useHouseStore'
import { radius } from '../../theme'
import { designTitle, openQuantities, whyNotOpened } from '../../utils/planPack'
import { planQuantities, unitsSentence } from '../../utils/quantities'
import { downloadQuantitiesCsv } from '../../utils/quantitiesFile'
import { solidButtonStyle } from './uiStyles'

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

// The shopping list and the quantities of the plan, counted from it: the floor, walls, paint, doors, windows, stairs, and every piece of furniture
// and fittings placed. It has no prices (they differ from place to place): print it or save it as a PDF, or download it as a spreadsheet,
// and fill in the Price column there. It works the same signed in or out, and nothing is kept: it is counted again from the plan each time.
export default function QuantitiesDialog({ onClose, color }) {
  const rooms = useHouseStore((s) => s.rooms)
  const unit = useHouseStore((s) => s.unit)
  useDesignsStore((s) => s.activeDesignName) // (the file is named after the design that is open)
  const bill = useMemo(() => planQuantities(rooms, unit), [rooms, unit])
  const [message, setMessage] = useState(null) // null | { ok, text }

  const print = () => {
    const result = openQuantities()
    setMessage(result.ok ? null : { ok: false, text: whyNotOpened(result.reason) })
  }
  const download = () => {
    const result = downloadQuantitiesCsv({ name: designTitle(), bill })
    setMessage(result.ok ? { ok: true, text: `Saved as ${result.name}. Open it in Excel or Google Sheets.` } : { ok: false, text: result.reason === 'empty' ? whyNotOpened('empty') : "Couldn't make the file. Try again." })
  }

  const buttonBase = { flex: '1 1 auto', minHeight: 44, padding: '0 14px', borderRadius: radius.sm, fontSize: 13, fontWeight: 700, cursor: 'pointer' }
  const plainButton = { ...buttonBase, border: `1px solid ${color.border}`, background: color.bg, color: color.text }
  const note = { fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '0 0 8px' }

  return (
    <Modal title="Shopping list and quantities" onClose={onClose} color={color} width={600}>
      {bill.empty ? (
        <p style={{ fontSize: 13, color: color.text, lineHeight: 1.5, margin: 0 }}>There is nothing to count yet. Add a room to the plan first, then furnish it: everything you place is listed here.</p>
      ) : (
        <>
          <p style={note}>
            Counted from your plan, so check each figure on site before you buy or ask for a price. There are no prices: print the list or download it as a spreadsheet, and fill in the Price column there.
          </p>
          <p style={{ ...note, color: color.text, fontWeight: 600 }}>
            {plural(bill.totals.doors, 'door', 'doors')}, {plural(bill.totals.windows, 'window', 'windows')}, {plural(bill.totals.furniture, 'piece of furniture', 'pieces of furniture')}
            {bill.totals.stairs > 0 ? `, ${plural(bill.totals.stairs, 'staircase', 'staircases')}` : ''}
          </p>

          {bill.sections.map((section) => (
            <section key={section.key} aria-labelledby={`quantities-${section.key}`} style={{ margin: '0 0 16px' }}>
              <h3 id={`quantities-${section.key}`} style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, color: color.muted, margin: '0 0 4px' }}>
                {section.title}
              </h3>
              <p style={{ ...note, margin: '0 0 6px' }}>{section.note}</p>
              {section.rows.length === 0 ? (
                <p style={{ ...note, color: color.text }}>{section.empty}</p>
              ) : (
                <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                  {section.rows.map((r, i) => (
                    <li key={`${r.group}|${r.item}|${r.size}|${r.colour}|${i}`}>
                      {r.group && r.group !== section.rows[i - 1]?.group && (
                        <div style={{ fontSize: 12, fontWeight: 700, color: color.text, margin: '10px 0 0', paddingBottom: 2 }}>{r.group}</div>
                      )}
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, padding: '7px 0', borderTop: `1px solid ${color.border}` }}>
                        <span style={{ fontSize: 13, color: color.text, lineHeight: 1.4, minWidth: 0, overflowWrap: 'anywhere' }}>
                          {r.colour && <span aria-hidden="true" style={{ display: 'inline-block', width: 12, height: 12, marginRight: 6, verticalAlign: '-1px', background: r.colour, border: `1px solid ${color.text}`, borderRadius: 2 }} />}
                          {r.item}
                          {r.colour && <span style={{ color: color.muted }}> {r.colour}</span>}
                          {r.size && <span style={{ display: 'block', fontSize: 12, color: color.muted }}>{r.size}</span>}
                          {r.detail && <span style={{ display: 'block', fontSize: 12, color: color.muted }}>{r.detail}</span>}
                        </span>
                        <span style={{ fontSize: 13, fontWeight: 700, color: color.text, whiteSpace: 'nowrap', flexShrink: 0 }}>{r.shown}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          <div style={{ borderTop: `1px solid ${color.border}`, paddingTop: 10 }}>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {[...bill.notes, unitsSentence(bill.unit)].map((text) => (
                <li key={text} style={{ ...note, margin: '0 0 4px' }}>
                  {text}
                </li>
              ))}
            </ul>
          </div>
        </>
      )}

      {/* the buttons stay in reach however short the screen is: the lists scroll under them */}
      <div
        style={{
          position: 'sticky',
          bottom: -20,
          margin: '12px -20px -20px',
          padding: '10px 20px',
          background: color.bg,
          borderTop: `1px solid ${color.border}`,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <span role="status" style={{ flex: message ? '1 1 100%' : '1 1 0', minWidth: 0, order: -1, fontSize: 12, color: message && !message.ok ? color.danger : color.muted, lineHeight: 1.4 }}>
          {message?.text ?? ''}
        </span>
        {!bill.empty && (
          <>
            <button className="pixel-btn" onClick={print} style={plainButton}>
              Print, or save as PDF
            </button>
            <button className="pixel-btn" onClick={download} style={plainButton}>
              Download as a spreadsheet
            </button>
          </>
        )}
        <button className="pixel-btn" onClick={onClose} style={{ ...solidButtonStyle(color), ...buttonBase, border: `1px solid ${color.brand}` }}>
          Done
        </button>
      </div>
    </Modal>
  )
}
