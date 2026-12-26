// The shopping list and quantities as a spreadsheet file: plain CSV text that Excel, Numbers and Google Sheets open. One table, a row
// for each line of each list, with a Price column left empty to fill in (there are no prices in HomeVision). The writing of the
// numbers is in quantities.js; this is only the file.

export const CSV_COLUMNS = ['Section', 'Group', 'Item', 'Size', 'Colour', 'Details', 'Quantity', 'Unit', 'Price']

// Excel (and Sheets) run a cell that starts with one of these as a formula: a room named "=1+1" must stay a name
const FORMULA_START = /^[=+\-@\t\r]/

// one cell: text is quoted when it holds a comma, a quote or a line break (a quote inside is doubled), and one that could be
// read as a formula gets a quote mark in front, which the spreadsheet does not show. A number is written as it is.
export function csvCell(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : ''
  let text = String(value ?? '')
  if (FORMULA_START.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

// the whole file's text for `bill` (what planQuantities gives): a byte order mark first so that Excel reads × ² ³ as they are, and
// a line break (CRLF) after every row, as the format asks. Empty sections add no rows.
export function quantitiesCsv(bill) {
  const lines = [CSV_COLUMNS.map(csvCell).join(',')]
  bill.sections.forEach((section) =>
    section.rows.forEach((r) => lines.push([section.title, r.group, r.item, r.size, r.colour, r.detail, r.qty, r.unit, ''].map(csvCell).join(',')))
  )
  return `\uFEFF${lines.join('\r\n')}\r\n`
}

// a name for the file on disk: "My floor plan" -> "my-floor-plan-quantities.csv"
export function quantitiesFileName(name) {
  const slug = (name ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60)
  return `${slug || 'floor-plan'}-quantities.csv`
}

// hands the browser the file -> { ok: true, name } or { ok: false, reason: 'empty' | 'failed' }
export function downloadQuantitiesCsv({ name, bill }) {
  if (bill.empty) return { ok: false, reason: 'empty' }
  try {
    const blob = new Blob([quantitiesCsv(bill)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = quantitiesFileName(name)
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return { ok: true, name: link.download }
  } catch {
    return { ok: false, reason: 'failed' }
  }
}
