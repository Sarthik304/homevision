// The cost estimate as a page of its own, to print or save as a PDF: the home's range, a table of the rooms, a table for each room, the rates
// used, and the words that say what the figures cover and leave out, under a plain "Indicative only" line. Everything that came from a
// person (room names, the rate set's name, the note) goes through escapeHtml. The sums are in costEstimate.js; planPack.js's shell puts this
// into its page (a toolbar to print, and the not-a-construction-drawing note at the foot of every page).
import { INDICATIVE } from './costFile'
import { coverage, leftSentence, priceEstimate } from './costEstimate'
import { formatMoney, formatRange } from './costMoney'
import { roomQuantities } from './roomQuantities'
import { escapeHtml } from './planSheet'
import { shell } from './packHtml'

const esc = escapeHtml

// the few rules this page needs on top of the pack's (an inline style is how packHtml's own page is made, too)
const STYLE = `<style>
  .cost .indicative { border: 2px solid #111; border-radius: 6px; padding: 3mm 4mm; margin: 0 0 8px; font-size: 13px; }
  .cost .range { font-size: 20px; font-weight: 700; margin: 6px 0 2px; }
  .cost h4 { font-size: 13px; margin: 12px 0 3px; break-after: avoid; }
  .cost .room { break-inside: avoid; }
  .cost .none { color: #666; }
  .cost ul { margin: 0 0 8px; padding-left: 5mm; }
  .cost .keep { white-space: pre-wrap; overflow-wrap: anywhere; }
  .page table.rooms th:nth-child(1), .page table.rooms td:nth-child(1) { width: 50%; }
</style>`

const num = (n) => (n === null || n === undefined ? '\u2014' : String(n))

function roomTable(room, symbol) {
  const money = (value) => (value === null ? '<span class="none">no rate</span>' : esc(formatMoney(value, symbol)))
  const rows = room.lines
    .map((l) => {
      const rate = l.rateLow === null ? '' : l.rateLow === l.rateHigh ? num(l.rateLow) : `${num(l.rateLow)} to ${num(l.rateHigh)}`
      return `<tr><td>${esc(l.label)}${l.via ? '<span class="muted"> (all other furniture rate)</span>' : ''}</td><td class="num">${esc(l.shown)}</td><td class="num">${esc(rate)}</td><td class="num">${money(l.low)}</td><td class="num">${money(l.high)}</td></tr>`
    })
    .join('')
  return `<div class="room">
  <h4>${esc(room.name)}${room.floorName ? `<span class="muted"> \u00b7 ${esc(room.floorName)}</span>` : ''}: ${esc(room.low === null ? 'no rates typed for what is in it' : formatRange(room.low, room.high, symbol))}</h4>
  <div class="scroll"><table>
    <thead><tr><th>What</th><th class="num">How much</th><th class="num">Rate${symbol ? ` (${esc(symbol)})` : ''} per unit</th><th class="num">Low</th><th class="num">High</th></tr></thead>
    <tbody>${rows}<tr class="total"><th scope="row">${esc(room.name)} total</th><td></td><td></td><td class="num">${room.low === null ? '\u2014' : esc(formatMoney(room.low, symbol))}</td><td class="num">${room.high === null ? '\u2014' : esc(formatMoney(room.high, symbol))}</td></tr></tbody>
  </table></div>
</div>`
}

// the section for `estimate` (what priceEstimate gives) with the person's `settings` (symbol, name, note)
export function costHtml(estimate, settings, heading = 'Cost estimate') {
  if (estimate.empty) {
    return `<section class="page cost">
  <h2>${esc(heading)}</h2>
  <p class="muted">There is nothing to count yet: the plan has no rooms.</p>
</section>`
  }
  const { symbol } = estimate
  const cover = coverage(estimate)
  const used = estimate.categories.filter((c) => c.priced)
  const roomRows = estimate.rooms
    .map((room) => `<tr><td>${esc(room.name)}${room.floorName ? `<span class="muted"> \u00b7 ${esc(room.floorName)}</span>` : ''}<span class="small muted" style="display:block">${esc(room.summary)}</span></td><td class="num">${room.low === null ? '\u2014' : esc(formatMoney(room.low, symbol))}</td><td class="num">${room.high === null ? '\u2014' : esc(formatMoney(room.high, symbol))}</td></tr>`)
    .join('')
  const rates =
    used.length > 0
      ? `<h3>The rates used</h3>
  <p class="small muted">Typed in by the person who made this estimate. HomeVision has no prices of its own.</p>
  <div class="scroll"><table>
    <thead><tr><th>What</th><th>Per</th><th class="num">Low rate</th><th class="num">High rate</th></tr></thead>
    <tbody>${used.map((c) => `<tr><td>${esc(c.label)}${c.via ? '<span class="muted"> (all other furniture rate)</span>' : ''}</td><td>${esc(c.measure === 'area' ? c.unitLabel : 'piece')}</td><td class="num">${esc(num(c.rateLow))}</td><td class="num">${esc(num(c.rateHigh))}</td></tr>`).join('')}</tbody>
  </table></div>`
      : ''
  return `<section class="page cost">
  ${STYLE}
  <h2>${esc(heading)}</h2>
  <p class="indicative"><b>${esc(INDICATIVE)}</b> A rough guide for planning a budget: the amounts counted in the plan times rates that were typed in, not a price from a builder or a supplier.</p>
  ${settings.name ? `<p><b>Rate set:</b> ${esc(settings.name)}</p>` : ''}
  ${
    estimate.any
      ? `<p class="range">${esc(formatRange(estimate.low, estimate.high, symbol))}</p>
  <p class="small muted">${esc(leftSentence(estimate))} Each line is worked out from the exact amount and rounded to a whole number, so the figures add up.</p>`
      : '<p class="range none">No rates typed</p>\n  <p class="small muted">No rates were typed, so only what the plan is made of is shown. Type your own rates (from a quote or your contractor) to see a cost range.</p>'
  }
  <h3>By room</h3>
  <p class="small muted">A wall between two rooms is split half and half between them. An outside wall goes with the room inside it, and a wall drawn inside a room is that room's own.</p>
  <div class="scroll"><table class="rooms">
    <thead><tr><th>Room</th><th class="num">Low</th><th class="num">High</th></tr></thead>
    <tbody>${roomRows}<tr class="total"><th scope="row">Home total</th><td class="num">${estimate.low === null ? '\u2014' : esc(formatMoney(estimate.low, symbol))}</td><td class="num">${estimate.high === null ? '\u2014' : esc(formatMoney(estimate.high, symbol))}</td></tr></tbody>
  </table></div>
  <h3>Room by room</h3>
  ${estimate.rooms.map((room) => roomTable(room, symbol)).join('\n  ')}
  ${rates}
  <h3>Inclusions and exclusions</h3>
  <p class="small"><b>What the figure covers</b></p>
  ${cover.covered.length > 0 ? `<ul class="small">${cover.covered.map((c) => `<li><b>${esc(c.title)}:</b> ${esc(c.text)}</li>`).join('')}</ul>` : '<p class="small muted">Nothing is priced yet.</p>'}
  ${cover.left.length > 0 ? `<p class="small"><b>Counted, but with no rate, so not in the figure</b></p>\n  <ul class="small">${cover.left.map((c) => `<li><b>${esc(c.title)}:</b> ${esc(c.text)}</li>`).join('')}</ul>` : ''}
  <p class="small"><b>What it does not cover</b></p>
  <ul class="small">${cover.notCovered.map((text) => `<li>${esc(text)}</li>`).join('')}</ul>
  ${settings.note ? `<p class="small"><b>Note from the person who made this</b></p>\n  <p class="small keep">${esc(settings.note)}</p>` : ''}
</section>`
}

// the cost estimate on its own, as a page to print
export function costPageHtml({ title, dateText, rooms, unit, settings }) {
  const estimate = priceEstimate(roomQuantities(rooms), settings, unit)
  return shell(`${title} \u2014 cost estimate`, `<p class="kicker">${esc(title)} \u00b7 ${esc(dateText)}</p>\n${costHtml(estimate, settings)}`)
}
