// The printable plan sheet: the plan with each room's name, size and area written on it, the overall
// dimensions marked along two edges, and a table of the rooms underneath. This file is the thinking
// (numbers, text, layout of the labels); the editor draws the picture and opens the page.
import { toDisplayLength, formatLength } from './units'
import { houseExtent } from './dimensionLines'
import { AREA_UNIT, areaText, floorAreas, roomArea } from './areas'
import { DISCLAIMER } from '../constants/disclaimer'

export { roomArea }

// "125.0 sq ft" — a square-metre figure in the display unit's own square
export function formatArea(squareMeters, unit) {
  const side = toDisplayLength(1, unit)
  return `${(squareMeters * side * side).toFixed(1)} ${AREA_UNIT[unit] ?? unit}`
}

// the floor's carpet and built-up areas, written out (see areas.js for what each means)
function carpetAndBuiltUp(rooms, unit) {
  const { carpet, builtUp } = floorAreas(rooms)
  return { carpet: areaText(carpet, unit), builtUp: areaText(builtUp, unit) }
}

// -> { rows: [{ name, size, area }], total, carpet, builtUp } for the table
export function roomSummary(rooms, unit) {
  return {
    rows: rooms.map((room) => ({
      name: room.name,
      size: `${formatLength(room.width, unit)} × ${formatLength(room.height, unit)}`,
      area: formatArea(roomArea(room), unit),
    })),
    total: formatArea(rooms.reduce((sum, room) => sum + roomArea(room), 0), unit),
    ...(rooms.length > 0 ? carpetAndBuiltUp(rooms, unit) : {}),
  }
}

// Where to write things on the picture, in its own pixels. `view` says how the plan was drawn onto it:
// { scale, x, y } is the plan's zoom and pan (as on screen), `pixelRatio` how much bigger the picture is
// than the screen, and `sceneScale` / `padding` the editor's metres-to-pixels conversion.
export function planAnnotations(rooms, view, unit) {
  if (rooms.length === 0) return { labels: [], dimensions: [] }
  const toX = (meters) => ((meters * view.sceneScale + view.padding) * view.scale + view.x) * view.pixelRatio
  const toY = (meters) => ((meters * view.sceneScale + view.padding) * view.scale + view.y) * view.pixelRatio

  const labels = rooms.map((room) => ({
    x: toX(room.x + room.width / 2),
    y: toY(room.y + room.height / 2),
    lines: [room.name, `${formatLength(room.width, unit)} × ${formatLength(room.height, unit)}`, formatArea(roomArea(room), unit)],
  }))

  const { left, right, top, bottom } = houseExtent(rooms) // where the rooms really reach, turned ones included
  const gap = 28 * view.pixelRatio // how far outside the plan the dimension lines sit
  const dimensions = [
    { from: [toX(left), toY(top) - gap], to: [toX(right), toY(top) - gap], text: formatLength(right - left, unit), vertical: false },
    { from: [toX(left) - gap, toY(top)], to: [toX(left) - gap, toY(bottom)], text: formatLength(bottom - top, unit), vertical: true },
  ]
  return { labels, dimensions }
}

// draws the annotations onto a 2D canvas context
export function paintAnnotations(ctx, { labels, dimensions }, { text, muted, background }, pixelRatio = 2) {
  const size = 11 * pixelRatio
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  labels.forEach(({ x, y, lines }) => {
    ctx.font = `700 ${size}px sans-serif`
    const widest = Math.max(...lines.map((line) => ctx.measureText(line).width))
    const lineHeight = size * 1.25
    const boxHeight = lineHeight * lines.length + size * 0.4
    ctx.fillStyle = background
    ctx.globalAlpha = 0.82
    ctx.fillRect(x - widest / 2 - size * 0.4, y - boxHeight / 2, widest + size * 0.8, boxHeight) // keeps the text readable over furniture
    ctx.globalAlpha = 1
    lines.forEach((line, i) => {
      ctx.font = `${i === 0 ? 700 : 400} ${size}px sans-serif`
      ctx.fillStyle = i === 0 ? text : muted
      ctx.fillText(line, x, y - boxHeight / 2 + size * 0.2 + lineHeight * (i + 0.5))
    })
  })

  ctx.strokeStyle = muted
  ctx.fillStyle = text
  ctx.lineWidth = pixelRatio
  dimensions.forEach(({ from, to, text: label, vertical }) => {
    const tick = 5 * pixelRatio
    ctx.beginPath()
    ctx.moveTo(...from)
    ctx.lineTo(...to)
    ;[from, to].forEach(([px, py]) => {
      ctx.moveTo(vertical ? px - tick : px, vertical ? py : py - tick)
      ctx.lineTo(vertical ? px + tick : px, vertical ? py : py + tick)
    })
    ctx.stroke()
    ctx.save()
    ctx.translate((from[0] + to[0]) / 2, (from[1] + to[1]) / 2)
    if (vertical) ctx.rotate(-Math.PI / 2)
    ctx.font = `700 ${size}px sans-serif`
    ctx.fillStyle = background
    ctx.fillRect(-ctx.measureText(label).width / 2 - 4 * pixelRatio, -size * 0.7, ctx.measureText(label).width + 8 * pixelRatio, size * 1.4)
    ctx.fillStyle = text
    ctx.fillText(label, 0, 0)
    ctx.restore()
  })
}

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
}

// the whole sheet as a web page that prints itself on load (the browser's print dialog can "Save as PDF")
export function sheetHtml({ title, dateText, imageUrl, summary, background, text, qr = null, plot = null }) {
  const rows = summary.rows
    .map((row) => `<tr><td>${escapeHtml(row.name)}</td><td>${escapeHtml(row.size)}</td><td>${escapeHtml(row.area)}</td></tr>`)
    .join('')
  const areaRows = summary.carpet
    ? `
      <tr><td colspan="2">Carpet area — the floor you can walk on, inside the walls</td><td>${escapeHtml(summary.carpet)}</td></tr>
      <tr><td colspan="2">Built-up area — carpet area plus the walls</td><td>${escapeHtml(summary.builtUp)}</td></tr>`
    : ''
  // the plot, when there is one: its area, how much of it the ground floor covers and what is left over outside (see plot.js), and any room over its line
  const plotRows = plot
    ? plot.rows.map((row) => `
      <tr><td colspan="2">${escapeHtml(row.label)}${row.note ? ` — ${escapeHtml(row.note)}` : ''}</td><td>${escapeHtml(row.value)}</td></tr>`).join('') +
      plot.warnings.map((warning) => `
      <tr><td colspan="3">Note: ${escapeHtml(warning)}</td></tr>`).join('')
    : ''
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(title)}</title>
<style>
  @page { size: A4 landscape; margin: 12mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: 'Noto Sans', -apple-system, 'Segoe UI', Roboto, sans-serif; color: ${escapeHtml(text)}; background: ${escapeHtml(background)}; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  header { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 3px solid #ffda1a; padding-bottom: 6px; margin-bottom: 10px; }
  h1 { font-size: 20px; margin: 0; }
  header span { font-size: 12px; opacity: 0.7; }
  img { display: block; max-width: 100%; max-height: 135mm; margin: 0 auto; }
  table { border-collapse: collapse; width: 100%; margin-top: 10px; font-size: 12px; }
  th, td { text-align: left; padding: 4px 8px; border-bottom: 1px solid rgba(128,128,128,0.35); }
  th { font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; opacity: 0.7; }
  tfoot { display: table-row-group; } /* the totals once, at the end, not at the foot of every page */
  tr, .note { break-inside: avoid; }
  tfoot td { font-weight: 700; border-bottom: none; }
  .foot { display: flex; align-items: center; gap: 14px; margin-top: 12px; break-inside: avoid; }
  .note { margin: 12px 0 0; font-size: 11px; line-height: 1.5; opacity: 0.75; }
  .foot .note { flex: 1; margin: 0; }
  .scan { display: flex; align-items: center; gap: 8px; font-size: 11px; line-height: 1.4; max-width: 90mm; }
  .scan img { width: 24mm; height: 24mm; image-rendering: pixelated; flex-shrink: 0; margin: 0; }
  .scan small { display: block; opacity: 0.7; word-break: break-all; }
  .toolbar { display: none; }
  @media screen {
    body { padding: 16px; }
    .toolbar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 12px; }
    .toolbar button { min-height: 44px; padding: 0 16px; font: inherit; font-weight: 700; border-radius: 4px; border: 1px solid #0058a3; background: #0058a3; color: #fff; cursor: pointer; }
    .toolbar span { flex: 1 1 220px; font-size: 12px; opacity: 0.8; }
  }
</style></head>
<body>
  <div class="toolbar"><button id="sheet-print" type="button">Print, or save as PDF</button><span>If the print window did not open by itself, press this. Choose "Save as PDF" as the printer to get a file you can send.</span></div>
  <header><h1>${escapeHtml(title)}</h1><span>${escapeHtml(dateText)} · drawn with HomeVision</span></header>
  <img src="${escapeHtml(imageUrl)}" alt="Floor plan">
  <table>
    <thead><tr><th>Room</th><th>Size</th><th>Floor area</th></tr></thead>
    <tbody>${rows}</tbody>
    <tfoot>
      <tr><td colspan="2">Total of the rooms</td><td>${escapeHtml(summary.total)}</td></tr>${areaRows}${plotRows}
    </tfoot>
  </table>
  <div class="foot">
    <p class="note">${escapeHtml(DISCLAIMER)}</p>${qr ? `
    <div class="scan"><img src="${escapeHtml(qr.imageUrl)}" alt="QR code to open this plan"><span>Scan to open this plan in 3D<small>${escapeHtml(qr.link)}</small></span></div>` : ''}
  </div>
</body></html>`
}
