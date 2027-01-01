import { Fragment, useEffect, useId, useState } from 'react'
import { radius } from '../../theme'
import { MAX_RATE, parseRateText, rateFromShown, rateText } from '../../utils/costRates'
import { formatMoney, formatSpan } from '../../utils/costMoney'
import { textInputStyle } from './uiStyles'

// The pieces of the cost estimate dialog: a rate field, a folded group of them, and the table of rooms with each room's counted lines.

// One rate typed in a text field (so a point can be typed, a field can be emptied, and nothing fights the typing): the field keeps the
// text while it has focus, and shows the kept rate, tidied, when it does not. `stored` is the rate as kept (per square metre or per piece).
export function RateField({ label, side, measure, stored, unit, per, onChange, color }) {
  const id = useId()
  const [text, setText] = useState(() => rateText(measure, stored, unit))
  const [focused, setFocused] = useState(false)
  useEffect(() => {
    if (!focused) setText(rateText(measure, stored, unit))
  }, [stored, unit, measure, focused])

  const change = (e) => {
    const next = e.target.value
    if (!/^[0-9.,\s]*$/.test(next)) return // (only digits, a point and commas are typed here)
    setText(next)
    const parsed = parseRateText(next)
    if (!parsed.ok) return
    onChange(parsed.value === null ? null : Math.min(MAX_RATE, rateFromShown(measure, parsed.value, unit)))
  }
  return (
    <label htmlFor={id} style={{ display: 'block', flex: '0 0 96px', width: 96 }}>
      <span aria-hidden="true" style={{ display: 'block', fontSize: 11, color: color.muted, marginBottom: 2, whiteSpace: 'nowrap' }}>
        {side === 'low' ? 'Low' : 'High'} {per}
      </span>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        aria-label={`${label}, ${side} rate ${per}`}
        value={text}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={change}
        style={textInputStyle(color)}
      />
    </label>
  )
}

// a kind of thing, what is counted of it, and its two rate fields
export function RateRow({ label, hint, measure, entry, unit, per, onRate, color }) {
  return (
    <div role="group" aria-label={label} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 8, padding: '8px 0', borderTop: `1px solid ${color.border}` }}>
      <div style={{ flex: '1 1 200px', minWidth: 0 }}>
        <div style={{ fontSize: 13, color: color.text, lineHeight: 1.35, overflowWrap: 'anywhere' }}>{label}</div>
        {hint && <div style={{ fontSize: 12, color: color.muted, lineHeight: 1.35 }}>{hint}</div>}
      </div>
      {['low', 'high'].map((side) => (
        <RateField key={side} label={label} side={side} measure={measure} stored={entry?.[side] ?? null} unit={unit} per={per} onChange={(value) => onRate(side, value)} color={color} />
      ))}
    </div>
  )
}

// a group of rates that folds away to its heading
export function Fold({ title, summary, open, onToggle, color, children }) {
  const bodyId = useId()
  return (
    <div style={{ border: `1px solid ${color.border}`, borderRadius: radius.sm, marginBottom: 8, background: color.bg }}>
      <button
        type="button"
        className="pixel-btn"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={onToggle}
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, width: '100%', minHeight: 44, padding: '0 12px', background: 'transparent', border: 'none', color: color.text, fontSize: 13, fontWeight: 700, cursor: 'pointer', textAlign: 'left' }}
      >
        <span>{title}</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 400, fontSize: 12, color: color.muted }}>
          {summary}
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" focusable="false" style={{ flexShrink: 0, transform: open ? 'rotate(180deg)' : 'none' }}>
            <path d="M2 4.5 6 8.5 10 4.5" fill="none" stroke={color.muted} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>
      <div id={bodyId} hidden={!open} style={{ padding: open ? '0 12px 6px' : 0 }}>
        {open && children}
      </div>
    </div>
  )
}

// the rooms down the page with what each costs, low and high; a room opens to the lines that make up its figure
export function RoomTable({ estimate, color }) {
  const [open, setOpen] = useState(() => new Set())
  const prefix = useId()
  const toggle = (id) =>
    setOpen((now) => {
      const next = new Set(now)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  const { symbol } = estimate
  const cell = { padding: '8px 6px', borderTop: `1px solid ${color.border}`, fontSize: 13, color: color.text, verticalAlign: 'top', textAlign: 'right', whiteSpace: 'nowrap' }
  const head = { padding: '4px 6px', fontSize: 11, fontWeight: 700, color: color.muted, textAlign: 'right', textTransform: 'uppercase', letterSpacing: 0.4 }
  const figure = (value) => (value === null ? <span style={{ color: color.muted }}>{'\u2014'}</span> : formatMoney(value, symbol))

  return (
    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
      <caption style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Cost by room, low and high</caption>
      <thead>
        <tr>
          <th scope="col" style={{ ...head, textAlign: 'left' }}>
            Room
          </th>
          <th scope="col" style={head}>
            Low
          </th>
          <th scope="col" style={head}>
            High
          </th>
        </tr>
      </thead>
      <tbody>
        {estimate.rooms.map((room, index) => {
          const key = `${prefix}-${index}`
          const shown = open.has(index)
          return (
            <Fragment key={key}>
              <tr>
                <th scope="row" style={{ ...cell, textAlign: 'left', whiteSpace: 'normal', fontWeight: 400, padding: '4px 6px' }}>
                  <button
                    type="button"
                    className="pixel-btn"
                    aria-expanded={shown}
                    aria-controls={key}
                    onClick={() => toggle(index)}
                    style={{ display: 'block', width: '100%', minHeight: 44, padding: '4px 0', background: 'transparent', border: 'none', color: color.text, fontSize: 13, textAlign: 'left', cursor: 'pointer' }}
                  >
                    <span style={{ fontWeight: 700, overflowWrap: 'anywhere' }}>
                      {room.name}
                      {room.floorName && <span style={{ fontWeight: 400, color: color.muted }}> {'\u00b7'} {room.floorName}</span>}
                    </span>
                    <span style={{ display: 'block', fontSize: 12, color: color.muted, lineHeight: 1.35 }}>{room.summary}</span>
                    <span style={{ display: 'block', fontSize: 12, color: color.brand }}>{shown ? 'Hide what is counted' : 'Show what is counted'}</span>
                  </button>
                </th>
                <td style={cell}>{figure(room.low)}</td>
                <td style={cell}>{figure(room.high)}</td>
              </tr>
              {shown && (
                <tr id={key}>
                  <td colSpan={3} style={{ padding: '0 6px 8px' }}>
                    <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                      {room.lines.map((line) => (
                        <li key={line.key} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '5px 0', borderTop: `1px dotted ${color.border}`, fontSize: 12, lineHeight: 1.4 }}>
                          <span style={{ minWidth: 0, color: color.text, overflowWrap: 'anywhere' }}>
                            {line.label}
                            <span style={{ display: 'block', color: color.muted }}>
                              {line.shown}
                              {line.rateLow !== null && ` at ${line.rateLow === line.rateHigh ? line.rateLow : `${line.rateLow} to ${line.rateHigh}`} ${line.measure === 'area' ? `per ${line.unitLabel}` : 'each'}${line.via ? ' (all other furniture rate)' : ''}`}
                            </span>
                          </span>
                          <span style={{ flexShrink: 0, whiteSpace: 'nowrap', textAlign: 'right', color: line.low === null ? color.muted : color.text }}>{formatSpan(line.low, line.high, symbol)}</span>
                        </li>
                      ))}
                    </ul>
                  </td>
                </tr>
              )}
            </Fragment>
          )
        })}
        <tr>
          <th scope="row" style={{ ...cell, textAlign: 'left', fontWeight: 700, borderTop: `2px solid ${color.text}` }}>
            Home total
          </th>
          <td style={{ ...cell, fontWeight: 700, borderTop: `2px solid ${color.text}` }}>{figure(estimate.low)}</td>
          <td style={{ ...cell, fontWeight: 700, borderTop: `2px solid ${color.text}` }}>{figure(estimate.high)}</td>
        </tr>
      </tbody>
    </table>
  )
}
