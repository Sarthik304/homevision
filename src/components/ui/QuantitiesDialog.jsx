import { useMemo, useState } from 'react'
import Modal from './Modal'
import useDesignsStore from '../../store/useDesignsStore'
import useHouseStore from '../../store/useHouseStore'
import { designTitle, openQuantities, whyNotOpened } from '../../utils/planPack'
import { planQuantities } from '../../utils/quantities'
import { downloadQuantitiesCsv } from '../../utils/quantitiesFile'
import { DialogButton, DialogFooter } from './DialogFooter'
import { dialogButtonStyles } from './uiStyles'

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

// "There are no doors on the plan yet. Select a room and add one…" -> "There are no doors on the plan yet." (what is true now, not how to fix it)
const firstSentence = (text) => text.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? text

// parts whose figures are counted by size, and what they carry is for an engineer
const ENGINEER_SECTIONS = ['columns', 'beams']

// The shopping list and the quantities of the plan, counted from it: the floor, walls, paint, doors, windows, stairs, and every piece of furniture
// and fittings placed. It has no prices (they differ from place to place): print it or save it as a PDF, or download it as a spreadsheet,
// and fill in the Price column there. It works the same signed in or out, and nothing is kept: it is counted again from the plan each time.
// The dialog holds one short disclaimer and the figures; how each part is counted is in the Help (the printed list keeps its notes).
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
    setMessage(result.ok ? { ok: true, text: `Saved as ${result.name}.` } : { ok: false, text: result.reason === 'empty' ? whyNotOpened('empty') : "Couldn't make the file. Try again." })
  }

  const buttons = dialogButtonStyles(color, true)
  const note = { fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '0 0 8px' }

  return (
    <Modal title="Shopping list and quantities" onClose={onClose} color={color} width={600}>
      {bill.empty ? (
        <p style={{ fontSize: 13, color: color.text, lineHeight: 1.5, margin: 0 }}>There is nothing to count yet.</p>
      ) : (
        <>
          <p style={note}>Counted from the plan. Check on site before you buy.</p>
          <p style={{ ...note, color: color.text, fontWeight: 600 }}>
            {plural(bill.totals.doors, 'door', 'doors')}, {plural(bill.totals.windows, 'window', 'windows')}, {plural(bill.totals.furniture, 'piece of furniture', 'pieces of furniture')}
            {bill.totals.stairs > 0 ? `, ${plural(bill.totals.stairs, 'staircase', 'staircases')}` : ''}
          </p>

          {bill.sections.map((section) => (
            <section key={section.key} aria-labelledby={`quantities-${section.key}`} style={{ margin: '0 0 16px' }}>
              <h3 id={`quantities-${section.key}`} style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, color: color.muted, margin: '0 0 4px' }}>
                {section.title}
              </h3>
              {section.wallpaper > 0 && (
                <p style={{ ...note, margin: '0 0 6px' }}>
                  {section.wallpaper === 1 ? 'One wall face has a wallpaper' : `${section.wallpaper} wall faces have a wallpaper`}: not counted as paint.
                </p>
              )}
              {ENGINEER_SECTIONS.includes(section.key) && <p style={{ ...note, margin: '0 0 6px' }}>What it is made of and carries: ask your engineer.</p>}
              {section.rows.length === 0 ? (
                <p style={{ ...note, color: color.text }}>{firstSentence(section.empty)}</p>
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
        </>
      )}

      <DialogFooter color={color} spaced>
        <span role="status" style={{ flex: message ? '1 1 100%' : '1 1 0', minWidth: 0, order: -1, fontSize: 12, color: message && !message.ok ? color.danger : color.muted, lineHeight: 1.4 }}>
          {message?.text ?? ''}
        </span>
        {!bill.empty && (
          <>
            <DialogButton look={buttons.plain} onClick={print}>Print, or save as PDF</DialogButton>
            <DialogButton look={buttons.plain} onClick={download}>Download as a spreadsheet</DialogButton>
          </>
        )}
        <DialogButton look={buttons.done} onClick={onClose}>Done</DialogButton>
      </DialogFooter>
    </Modal>
  )
}
