import { useId, useMemo, useState } from 'react'
import Modal from './Modal'
import { Fold, RateRow, RoomTable } from './CostParts'
import useDesignsStore from '../../store/useDesignsStore'
import useHouseStore from '../../store/useHouseStore'
import { radius } from '../../theme'
import { AREA_UNIT } from '../../utils/areas'
import { priceEstimate } from '../../utils/costEstimate'
import { downloadCostCsv } from '../../utils/costFile'
import { formatRange } from '../../utils/costMoney'
import { openCostEstimate } from '../../utils/costPrint'
import { MAX_NAME, MAX_NOTE, SYMBOLS, cleanRates, rateCount, rateUnit, readRates, withRate, writeRates, emptyRates } from '../../utils/costRates'
import { designTitle, whyNotOpened } from '../../utils/planPack'
import { GROUPS, OTHER_FURNITURE, roomQuantities } from '../../utils/roomQuantities'
import { DialogButton, DialogFooter } from './DialogFooter'
import { dialogButtonStyles, textInputStyle } from './uiStyles'

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

// The cost estimate: what the plan is made of, room by room, times RATES THE PERSON TYPES IN (from a quote, or their contractor). HomeVision
// has no prices of its own and shows none: with no rates it only counts. For each kind of thing there is a low and a high rate (one alone is
// both). The result is a low and a high figure for the home, a table of the rooms, and a page to print or a spreadsheet to download (the
// page lists what the figures cover and leave out; the dialog holds one short disclaimer, the rest is in the Help). The rates, the currency
// symbol and the notes are kept in THIS BROWSER only (utils/costRates.js), never in the plan, its link or a saved design, so it works the
// same signed in or out. Counting is in utils/roomQuantities.js, sums in costEstimate.js.
export default function CostEstimateDialog({ onClose, color }) {
  const rooms = useHouseStore((s) => s.rooms)
  const unit = useHouseStore((s) => s.unit)
  useDesignsStore((s) => s.activeDesignName) // (the file is named after the design that is open)
  const counts = useMemo(() => roomQuantities(rooms), [rooms])
  const [typed, setTyped] = useState(readRates) // what the fields hold: the rates as typed, unchanged
  const [kept, setKept] = useState(true) // false when this browser would not keep them
  const [message, setMessage] = useState(null) // null | { ok, text }
  const [confirmClear, setConfirmClear] = useState(false)
  const settings = useMemo(() => cleanRates(typed), [typed])
  const estimate = useMemo(() => priceEstimate(counts, settings, unit), [counts, settings, unit])
  const groups = GROUPS.filter((g) => counts.categories.some((c) => c.group === g.key))
  const [openGroups, setOpenGroups] = useState(() => new Set(rateCount(typed) === 0 && groups.length > 0 ? [groups[0].key] : []))
  const ids = { symbol: useId(), name: useId() }

  const update = (next) => {
    setTyped(next)
    setKept(writeRates(next))
    setMessage(null)
  }
  const toggleGroup = (key) =>
    setOpenGroups((now) => {
      const next = new Set(now)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  const print = () => {
    const result = openCostEstimate(settings)
    setMessage(result.ok ? null : { ok: false, text: whyNotOpened(result.reason) })
  }
  const download = () => {
    const result = downloadCostCsv({ name: designTitle(), estimate, settings })
    setMessage(result.ok ? { ok: true, text: `Saved as ${result.name}.` } : { ok: false, text: result.reason === 'empty' ? whyNotOpened('empty') : "Couldn't make the file. Try again." })
  }

  const unitName = AREA_UNIT[rateUnit(unit)]
  const buttons = dialogButtonStyles(color, true)
  const note = { fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '0 0 8px' }
  const heading = { fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, color: color.muted, margin: '0 0 4px' }
  const fieldLabel = { display: 'block', fontSize: 12, color: color.muted, margin: '0 0 4px' }
  const section = { margin: '0 0 18px' }

  return (
    <Modal title="Cost estimate" onClose={onClose} color={color} width={640}>
      {estimate.empty ? (
        <p style={{ fontSize: 13, color: color.text, lineHeight: 1.5, margin: 0 }}>There is nothing to estimate yet.</p>
      ) : (
        <>
          <p data-indicative style={{ margin: '0 0 10px', padding: '8px 10px', border: `1.5px solid ${color.text}`, borderRadius: radius.sm, fontSize: 13, lineHeight: 1.5, color: color.text }}>
            <strong>Indicative only {'\u2014'} not a quote.</strong>
          </p>

          <section aria-labelledby="cost-result" style={section}>
            <h3 id="cost-result" style={heading}>
              Your estimate
            </h3>
            {estimate.any ? (
              <>
                <div data-range style={{ fontSize: 20, fontWeight: 800, color: color.text, lineHeight: 1.3, margin: '2px 0 4px' }}>{formatRange(estimate.low, estimate.high, estimate.symbol)}</div>
                {estimate.left.length > 0 && (
                  <p style={note}>
                    Not in the figure, no rate yet: {estimate.left.slice(0, 3).map((c) => c.label).join(', ')}
                    {estimate.left.length > 3 ? ` and ${estimate.left.length - 3} more` : ''}.
                  </p>
                )}
              </>
            ) : (
              <p style={{ ...note, color: color.text, fontWeight: 600 }}>No rates typed yet.</p>
            )}
          </section>

          <section aria-labelledby="cost-settings" style={section}>
            <h3 id="cost-settings" style={heading}>
              Currency and rate set
            </h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ flex: '0 1 150px' }}>
                <label htmlFor={ids.symbol} style={fieldLabel}>
                  Currency symbol
                </label>
                <select id={ids.symbol} value={settings.symbol} onChange={(e) => update({ ...typed, symbol: e.target.value })} style={{ ...textInputStyle(color), minHeight: 36 }}>
                  {SYMBOLS.map((s) => (
                    <option key={s.label} value={s.symbol}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ flex: '1 1 220px' }}>
                <label htmlFor={ids.name} style={fieldLabel}>
                  Rate set name (optional)
                </label>
                <input id={ids.name} type="text" value={typed.name} maxLength={MAX_NAME} placeholder="The city, or your contractor" onChange={(e) => update({ ...typed, name: e.target.value })} style={textInputStyle(color)} />
              </div>
            </div>
          </section>

          <section aria-labelledby="cost-rates" style={section}>
            <h3 id="cost-rates" style={heading}>
              Your rates
            </h3>
            {groups.map((group) => {
              const rows = estimate.categories.filter((c) => c.group === group.key && c.key !== OTHER_FURNITURE)
              const own = rows.filter((c) => settings.rates[c.key]).length + (group.key === 'furniture' && settings.rates[OTHER_FURNITURE] ? 1 : 0)
              const total = rows.length + (group.key === 'furniture' ? 1 : 0)
              const row = (key, label, hint, measure) => (
                <RateRow key={key} label={label} hint={hint} measure={measure} entry={typed.rates[key]} unit={unit} per={measure === 'area' ? `per ${unitName}` : 'each'} onRate={(side, value) => update(withRate(typed, key, side, value))} color={color} />
              )
              return (
                <Fold key={group.key} title={group.title} summary={`${own} of ${total} typed`} open={openGroups.has(group.key)} onToggle={() => toggleGroup(group.key)} color={color}>
                  {group.key === 'furniture' && row(OTHER_FURNITURE, 'All other furniture', null, 'count')}
                  {rows.map((c) => row(c.key, c.label, `${c.shown} in your plan`, c.measure))}
                </Fold>
              )
            })}
          </section>

          <section aria-labelledby="cost-rooms" style={section}>
            <h3 id="cost-rooms" style={heading}>
              Cost by room
            </h3>
            <RoomTable estimate={estimate} color={color} />
          </section>

          <section aria-labelledby="cost-note" style={section}>
            <h3 id="cost-note" style={heading}>
              Your note
            </h3>
            <textarea
              aria-label="Your own note, printed with the estimate"
              value={typed.note}
              maxLength={MAX_NOTE}
              rows={3}
              placeholder="For example: rates from the March quote"
              onChange={(e) => update({ ...typed, note: e.target.value })}
              style={{ ...textInputStyle(color), resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.4 }}
            />
          </section>

          <div style={{ borderTop: `1px solid ${color.border}`, paddingTop: 10 }}>
            {!kept && <p style={{ ...note, color: color.danger, fontWeight: 600 }}>This browser would not keep them: they work until you close this page.</p>}
            {rateCount(settings) > 0 &&
              (confirmClear ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                  <span style={{ ...note, margin: 0, flex: '1 1 160px' }}>Clear all {plural(rateCount(settings), 'rate', 'rates')}?</span>
                  <DialogButton
                    look={buttons.plain}
                    onClick={() => {
                      update({ ...emptyRates(), symbol: typed.symbol, name: typed.name, note: typed.note })
                      setConfirmClear(false)
                      setMessage({ ok: true, text: 'Your rates are cleared.' })
                    }}
                  >
                    Yes, clear them
                  </DialogButton>
                  <DialogButton look={buttons.plain} onClick={() => setConfirmClear(false)}>Keep them</DialogButton>
                </div>
              ) : (
                <DialogButton look={{ ...buttons.plain, flex: '0 0 auto' }} onClick={() => setConfirmClear(true)}>Clear all rates</DialogButton>
              ))}
          </div>
        </>
      )}

      <DialogFooter color={color} spaced>
        <span role="status" style={{ flex: message ? '1 1 100%' : '1 1 0', minWidth: 0, order: -1, fontSize: 12, color: message && !message.ok ? color.danger : color.muted, lineHeight: 1.4 }}>
          {message?.text ?? ''}
        </span>
        {!estimate.empty && (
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
