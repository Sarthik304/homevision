import { useId, useMemo, useState } from 'react'
import Modal from './Modal'
import { Fold, RateRow, RoomTable } from './CostParts'
import useDesignsStore from '../../store/useDesignsStore'
import useHouseStore from '../../store/useHouseStore'
import { radius } from '../../theme'
import { AREA_UNIT } from '../../utils/areas'
import { NOT_COVERED, coverage, leftSentence, priceEstimate } from '../../utils/costEstimate'
import { downloadCostCsv } from '../../utils/costFile'
import { formatRange } from '../../utils/costMoney'
import { openCostEstimate } from '../../utils/costPrint'
import { MAX_NAME, MAX_NOTE, SYMBOLS, cleanRates, rateCount, rateUnit, readRates, withRate, writeRates, emptyRates } from '../../utils/costRates'
import { designTitle, whyNotOpened } from '../../utils/planPack'
import { GROUPS, OTHER_FURNITURE, roomQuantities } from '../../utils/roomQuantities'
import { solidButtonStyle, textInputStyle } from './uiStyles'

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

// The cost estimate: what the plan is made of, room by room, times RATES THE PERSON TYPES IN (from a quote, or their contractor). HomeVision
// has no prices of its own and shows none: with no rates it only counts. For each kind of thing there is a low and a high rate (one alone is
// both). The result is a low and a high figure for the home, a table of the rooms, what the figures cover and leave out, and a page to print
// or a spreadsheet to download. The rates, the currency symbol and the notes are kept in THIS BROWSER only (utils/costRates.js), never in the
// plan, its link or a saved design, so it works the same signed in or out. Counting is in utils/roomQuantities.js, sums in costEstimate.js.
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
  const cover = useMemo(() => coverage(estimate), [estimate])
  const groups = GROUPS.filter((g) => counts.categories.some((c) => c.group === g.key))
  const [openGroups, setOpenGroups] = useState(() => new Set(rateCount(typed) === 0 && groups.length > 0 ? [groups[0].key] : []))
  const ids = { symbol: useId(), name: useId(), note: useId() }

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
    setMessage(result.ok ? { ok: true, text: `Saved as ${result.name}. Open it in Excel or Google Sheets.` } : { ok: false, text: result.reason === 'empty' ? whyNotOpened('empty') : "Couldn't make the file. Try again." })
  }

  const unitName = AREA_UNIT[rateUnit(unit)]
  const buttonBase = { flex: '1 1 auto', minHeight: 44, padding: '0 14px', borderRadius: radius.sm, fontSize: 13, fontWeight: 700, cursor: 'pointer' }
  const plainButton = { ...buttonBase, border: `1px solid ${color.border}`, background: color.bg, color: color.text }
  const note = { fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '0 0 8px' }
  const heading = { fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, color: color.muted, margin: '0 0 4px' }
  const fieldLabel = { display: 'block', fontSize: 12, color: color.muted, margin: '0 0 4px' }
  const section = { margin: '0 0 18px' }

  return (
    <Modal title="Cost estimate" onClose={onClose} color={color} width={640}>
      {estimate.empty ? (
        <p style={{ fontSize: 13, color: color.text, lineHeight: 1.5, margin: 0 }}>There is nothing to estimate yet. Add a room to the plan first, then furnish it: everything in it is counted here.</p>
      ) : (
        <>
          <p data-indicative style={{ margin: '0 0 10px', padding: '8px 10px', border: `1.5px solid ${color.text}`, borderRadius: radius.sm, fontSize: 13, lineHeight: 1.5, color: color.text }}>
            <strong>Indicative only {'\u2014'} not a quote.</strong> A rough guide for planning a budget, not a price from a builder or a supplier.
          </p>
          <p style={note}>
            HomeVision has no prices of its own. You type your own rates (from a quote or your contractor), and each is multiplied by what is counted in your plan, room by room.
          </p>

          <section aria-labelledby="cost-result" style={section}>
            <h3 id="cost-result" style={heading}>
              Your estimate
            </h3>
            {estimate.any ? (
              <>
                <div data-range style={{ fontSize: 20, fontWeight: 800, color: color.text, lineHeight: 1.3, margin: '2px 0 4px' }}>{formatRange(estimate.low, estimate.high, estimate.symbol)}</div>
                <p style={note}>{leftSentence(estimate)}</p>
                {estimate.left.length > 0 && (
                  <p style={note}>
                    No rate yet: {estimate.left.slice(0, 6).map((c) => c.label).join(', ')}
                    {estimate.left.length > 6 ? ` and ${estimate.left.length - 6} more` : ''}.
                  </p>
                )}
              </>
            ) : (
              <p style={{ ...note, color: color.text, fontWeight: 600 }}>Type your own rates (from a quote or your contractor) to see a cost range.</p>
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
            <p style={{ ...note, margin: '6px 0 0' }}>The symbol is only written beside the numbers: nothing is converted. {'\u20B9'} groups digits the Indian way (12,34,567). The rate set name is printed on the page.</p>
          </section>

          <section aria-labelledby="cost-rates" style={section}>
            <h3 id="cost-rates" style={heading}>
              Your rates
            </h3>
            <p style={note}>
              For each kind of thing, type a low and a high rate. If you only have one, type it in either box. Area rates are per {unitName}
              {unit === 'in' ? ' (your plan is in inches, but nobody prices a floor per square inch)' : ''}; the rest are per piece. A wall's rate is for one face (length times height). Only what is in your plan is listed, and rates you type are kept for next time.
            </p>
            {groups.map((group) => {
              const rows = estimate.categories.filter((c) => c.group === group.key && c.key !== OTHER_FURNITURE)
              const own = rows.filter((c) => settings.rates[c.key]).length + (group.key === 'furniture' && settings.rates[OTHER_FURNITURE] ? 1 : 0)
              const total = rows.length + (group.key === 'furniture' ? 1 : 0)
              const row = (key, label, hint, measure) => (
                <RateRow key={key} label={label} hint={hint} measure={measure} entry={typed.rates[key]} unit={unit} per={measure === 'area' ? `per ${unitName}` : 'each'} onRate={(side, value) => update(withRate(typed, key, side, value))} color={color} />
              )
              return (
                <Fold key={group.key} title={group.title} summary={`${own} of ${total} typed`} open={openGroups.has(group.key)} onToggle={() => toggleGroup(group.key)} color={color}>
                  {group.key === 'furniture' && row(OTHER_FURNITURE, 'All other furniture', 'Used for any piece below that has no rate of its own', 'count')}
                  {rows.map((c) => row(c.key, c.label, `${c.shown} in your plan`, c.measure))}
                </Fold>
              )
            })}
          </section>

          <section aria-labelledby="cost-rooms" style={section}>
            <h3 id="cost-rooms" style={heading}>
              Cost by room
            </h3>
            <p style={note}>
              A wall between two rooms is split half and half between them. An outside wall goes with the room inside it, and a wall drawn inside a room is that room's own. Paint on the outside goes with the room that built that wall. Each line is worked out from the exact amount and rounded to a whole number, so the figures add up.
            </p>
            <RoomTable estimate={estimate} color={color} />
          </section>

          <section aria-labelledby="cost-covers" style={section}>
            <h3 id="cost-covers" style={heading}>
              Inclusions and exclusions
            </h3>
            <p style={{ ...note, color: color.text, fontWeight: 600, margin: '0 0 2px' }}>What the figure covers</p>
            {cover.covered.length > 0 ? (
              <ul style={{ margin: '0 0 8px', paddingLeft: 18 }}>
                {cover.covered.map((c) => (
                  <li key={c.group} style={{ ...note, margin: '0 0 3px' }}>
                    <strong style={{ color: color.text }}>{c.title}:</strong> {c.text}
                  </li>
                ))}
              </ul>
            ) : (
              <p style={note}>Nothing yet: no rate is typed, so nothing is priced.</p>
            )}
            {cover.left.length > 0 && (
              <>
                <p style={{ ...note, color: color.text, fontWeight: 600, margin: '0 0 2px' }}>Counted, but with no rate, so not in the figure</p>
                <ul style={{ margin: '0 0 8px', paddingLeft: 18 }}>
                  {cover.left.map((c) => (
                    <li key={c.group} style={{ ...note, margin: '0 0 3px' }}>
                      <strong style={{ color: color.text }}>{c.title}:</strong> {c.text}
                    </li>
                  ))}
                </ul>
              </>
            )}
            <p style={{ ...note, color: color.text, fontWeight: 600, margin: '0 0 2px' }}>What it does not cover</p>
            <ul style={{ margin: '0 0 10px', paddingLeft: 18 }}>
              {NOT_COVERED.map((text) => (
                <li key={text} style={{ ...note, margin: '0 0 3px' }}>
                  {text}
                </li>
              ))}
            </ul>
            <label htmlFor={ids.note} style={fieldLabel}>
              Your own note (printed with the inclusions and exclusions)
            </label>
            <textarea id={ids.note} value={typed.note} maxLength={MAX_NOTE} rows={3} placeholder="For example: rates are from the contractor's quote of March, labour included" onChange={(e) => update({ ...typed, note: e.target.value })} style={{ ...textInputStyle(color), resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.4 }} />
          </section>

          <div style={{ borderTop: `1px solid ${color.border}`, paddingTop: 10 }}>
            <p style={note}>
              Your rates, symbol and notes are kept in this browser only, signed in or not. They are not part of your plan, your plan link or your saved designs, so nobody you share the plan with sees them.
              {!kept && <strong style={{ color: color.danger }}> This browser would not keep them: they work until you close this page.</strong>}
            </p>
            {rateCount(settings) > 0 &&
              (confirmClear ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                  <span style={{ ...note, margin: 0, flex: '1 1 160px' }}>Clear all {plural(rateCount(settings), 'rate', 'rates')}?</span>
                  <button
                    className="pixel-btn"
                    onClick={() => {
                      update({ ...emptyRates(), symbol: typed.symbol, name: typed.name, note: typed.note })
                      setConfirmClear(false)
                      setMessage({ ok: true, text: 'Your rates are cleared.' })
                    }}
                    style={plainButton}
                  >
                    Yes, clear them
                  </button>
                  <button className="pixel-btn" onClick={() => setConfirmClear(false)} style={plainButton}>
                    Keep them
                  </button>
                </div>
              ) : (
                <button className="pixel-btn" onClick={() => setConfirmClear(true)} style={{ ...plainButton, flex: '0 0 auto' }}>
                  Clear all rates
                </button>
              ))}
          </div>
        </>
      )}

      {/* the buttons stay in reach however short the screen is: the rest scrolls under them */}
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
        {!estimate.empty && (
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
