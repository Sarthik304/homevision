// The cost estimate as a spreadsheet file: plain CSV text that Excel, Numbers and Google Sheets open, in the same style as the shopping
// list's (quantitiesFile.js, whose cell writing is used, so a room or rate-set name that looks like a formula stays text). One table with
// a row for each kind of thing in each room, the rates used and the low and high cost as plain numbers (no symbol or commas, so a
// spreadsheet can add them up), then the home's total and the words that say what the figures are. The sums are in costEstimate.js.
import { csvCell } from './quantitiesFile'
import { groupTitle } from './roomQuantities'

export const INDICATIVE = 'Indicative only \u2014 not a quote.'

// the header of the money columns, with the currency symbol when there is one
const money = (name, symbol) => (symbol ? `${name} (${symbol})` : name)

// (a rate is per the unit in the Unit column: per sq ft, per m², per piece)
export const costColumns = (symbol) => ['Room', 'Floor', 'Group', 'Item', 'Quantity', 'Unit', money('Low rate', symbol), money('High rate', symbol), money('Low cost', symbol), money('High cost', symbol)]

// the whole file's text for `estimate` (what priceEstimate gives) with the person's `settings` (the rate set's name and note): a byte order
// mark first so that Excel reads the symbols as they are, and a line break (CRLF) after every row, as the format asks
export function costCsv(estimate, settings) {
  const lines = [costColumns(estimate.symbol).map(csvCell).join(',')]
  const row = (cells) => lines.push(cells.map(csvCell).join(','))
  estimate.rooms.forEach((room) =>
    room.lines.forEach((l) => row([room.name, room.floorName, groupTitle(l.group), l.label, l.qty, l.unitLabel, l.rateLow ?? '', l.rateHigh ?? '', l.low ?? '', l.high ?? '']))
  )
  row([])
  row(['Home total', '', '', '', '', '', '', '', estimate.low ?? '', estimate.high ?? ''])
  row([])
  row([INDICATIVE])
  row(['Worked out from the amounts counted in the plan times the rates typed in, per the unit in the Unit column, and left out where no rate was typed. Check every figure before relying on it.'])
  if (settings.name) row([`Rate set: ${settings.name}`])
  if (estimate.left.length > 0) row([`Counted but left out, because no rate was typed: ${estimate.left.map((c) => c.label).join(', ')}`])
  if (settings.note) row([`Note: ${settings.note}`])
  return `\uFEFF${lines.join('\r\n')}\r\n`
}

// a name for the file on disk: "My floor plan" -> "my-floor-plan-cost-estimate.csv"
export function costFileName(name) {
  const slug = (name ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60)
  return `${slug || 'floor-plan'}-cost-estimate.csv`
}

// hands the browser the file -> { ok: true, name } or { ok: false, reason: 'empty' | 'failed' }
export function downloadCostCsv({ name, estimate, settings }) {
  if (estimate.empty) return { ok: false, reason: 'empty' }
  try {
    const blob = new Blob([costCsv(estimate, settings)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = costFileName(name)
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return { ok: true, name: link.download }
  } catch {
    return { ok: false, reason: 'failed' }
  }
}
