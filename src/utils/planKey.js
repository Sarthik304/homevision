// North and scale on a plan: which way north points (set by the person; "not set" until they say, because a plan has to
// be told that and must not claim north is up), and a scale bar of a round length in the display unit. The same thinking
// draws them on the screen (components/editor/PlanKey.jsx) and onto a saved or printed picture (addPlanKey below).
import { toDisplayLength, fromDisplayLength } from './units'
import { footnoteSize } from './footnote'

// whole degrees clockwise from the top of the plan, 0–359; null for "not set" (and for anything that is not a number)
export function cleanNorth(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  return ((Math.round(value) % 360) + 360) % 360
}

const DIRECTIONS = ['up', 'to the top right', 'to the right', 'to the bottom right', 'down', 'to the bottom left', 'to the left', 'to the top left']

// "40° — north points roughly to the top right"
export function northText(north) {
  if (north === null || north === undefined) return 'Not set yet'
  const direction = DIRECTIONS[Math.round(north / 45) % 8]
  return `${north}° — north points ${north % 45 === 0 ? '' : 'roughly '}${direction}`
}

// The arrow: a point at the top, a notch at the bottom, drawn in a box 2 wide and 2 high around (0, 0) and turned to north.
// (A needle shape reads as "this way", where a plain triangle could be read as either.)
export const ARROW = [
  [0, -1],
  [0.5, 0.75],
  [0, 0.3],
  [-0.5, 0.75],
]

// the longest "round" length (1, 2 or 5 times a power of ten of `unit`) that fits in `maxPx` when a metre is `pxPerMetre`
// long -> { label: "10 ft", px } , or null when there is no room for any
export function scaleBar(pxPerMetre, unit, maxPx) {
  if (!(pxPerMetre > 0) || !(maxPx > 0)) return null
  const room = toDisplayLength(maxPx / pxPerMetre, unit) // how much of the unit fits
  const power = Math.floor(Math.log10(room))
  let value = null
  ;[5, 2, 1].forEach((step) => {
    const candidate = Number((step * 10 ** power).toPrecision(6))
    if (value === null && candidate <= room) value = candidate
  })
  if (value === null) return null
  return { label: `${value} ${unit}`, px: fromDisplayLength(value, unit) * pxPerMetre }
}

// Draws the arrow, turned to `north` degrees, with an "N" beside its point, centred on (cx, cy) and `radius` big.
function paintCompass(ctx, cx, cy, radius, north, { text, muted, background }) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.lineWidth = Math.max(1, radius / 16)
  ctx.strokeStyle = muted
  ctx.fillStyle = background
  ctx.beginPath()
  ctx.arc(0, 0, radius, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.rotate((north * Math.PI) / 180)
  ctx.fillStyle = text
  ctx.beginPath()
  ARROW.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x * radius * 0.8, y * radius * 0.8) : ctx.lineTo(x * radius * 0.8, y * radius * 0.8)))
  ctx.closePath()
  ctx.fill()
  ctx.restore()
  // the letter stays upright, just outside the circle on the side north is on
  const size = radius * 0.9
  const reach = radius + size * 0.7
  ctx.font = `700 ${size}px sans-serif`
  ctx.fillStyle = text
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('N', cx + Math.sin((north * Math.PI) / 180) * reach, cy - Math.cos((north * Math.PI) / 180) * reach)
}

// Draws the scale bar (`bar` from scaleBar) with its left end at (x, y) and its label above it.
function paintScaleBar(ctx, x, y, bar, size, { text }) {
  ctx.strokeStyle = text
  ctx.fillStyle = text
  ctx.lineWidth = Math.max(1.5, size / 6)
  const tick = size * 0.5
  ctx.beginPath()
  ctx.moveTo(x, y - tick)
  ctx.lineTo(x, y)
  ctx.lineTo(x + bar.px, y)
  ctx.lineTo(x + bar.px, y - tick)
  ctx.stroke()
  ctx.font = `700 ${size}px sans-serif`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(bar.label, x, y - tick - size * 0.25)
}

// A canvas holding `source` with a strip added below it that carries the scale bar at the left and, when north is set, the
// north arrow at the right. `pxPerMetre` is how long a metre is on `source`. The strip is the height it needs and no more;
// the source is not touched.
export function addPlanKey(source, { pxPerMetre, unit, north }, colors) {
  const size = footnoteSize(source.width)
  const bar = scaleBar(pxPerMetre, unit, source.width * 0.35)
  const strip = Math.round(size * (north === null ? 3.4 : 5.2))
  const canvas = document.createElement('canvas')
  canvas.width = source.width
  canvas.height = source.height + strip
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = colors.background
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(source, 0, 0)
  const margin = size * 3
  if (bar) paintScaleBar(ctx, margin, source.height + strip - size * 1.2, bar, size, colors)
  if (north !== null) {
    const radius = size * 1.5
    paintCompass(ctx, source.width - margin - size * 1.4, source.height + strip / 2, radius, north, colors)
  }
  return canvas
}
