// The 2D plan as one SVG drawing: a vector file that stays sharp at any size, for a document or a design tool. The shapes of
// the plan itself come from the screen (see konvaSvg.js); this adds what makes it a drawing: each room's name and size, the
// overall dimensions, a scale bar, the north arrow (when it is set), the title and the small print, and writes down the units
// and the scale.
//
// Units: one unit in the file is one centimetre of the real plan, and the file is given a size in millimetres that makes it
// 1:N on paper (the smallest round N from 1:50 up at which it fits an A4 sheet laid on its side). So a measurement taken off the
// drawing, times N, is the real one — and the scale bar says the same in the unit the plan is shown in.
import { houseExtent } from './dimensionLines'
import { withOutsideExtent } from './furnitureOutside'
import { PLOT_COLORS, plotArea, plotLabelText, withPlotExtent } from './plot'
import { planAnnotations } from './planSheet'
import { ARROW, northText, scaleBar } from './planKey'
import { wrapLines } from './footnote'
import { escapeXml } from './konvaSvg'
import { UNIT_OPTIONS } from './units'
import { SCALE, PADDING } from '../constants/floorPlan'
import { DISCLAIMER } from '../constants/disclaimer'

export const CM_PER_PX = 100 / SCALE // the plan is drawn SCALE pixels to a metre; the file counts in centimetres
export const PAPER_SCALES = [50, 100, 200, 500, 1000, 2000, 5000]
const PAPER = { width: 277, height: 190 } // mm: A4 on its side, inside a 10 mm margin
const MARGIN_PX = 70 // clear space round the plan (room for the dimension lines)
const STRIP_MM = 32 // paper under the plan for the scale, the north arrow, the title and the small print
const TEXT_MM = 3 // the size of the writing on the drawing, on paper
const SMALL_MM = 2.2
const LABEL_MM = 2.3 // a room's name and sizes: smaller, so the little rooms' writing does not run into the next room's
const FONT = "'Noto Sans', -apple-system, 'Segoe UI', Roboto, sans-serif"

const round = (value, places = 2) => String(Math.round(value * 10 ** places) / 10 ** places)

// the 1:N a plan this big (metres, margins included, not counting the strip under it) is drawn at
export function paperScale(widthMetres, heightMetres) {
  const fits = (n) => (widthMetres * 1000) / n <= PAPER.width && (heightMetres * 1000) / n + STRIP_MM <= PAPER.height
  return PAPER_SCALES.find(fits) ?? PAPER_SCALES[PAPER_SCALES.length - 1]
}

// a text element: `lines` is one line or several, written from (x, y) at `size` (rotated by `turn` degrees about that point)
function text(content, x, y, size, { fill, weight = 400, anchor = 'middle', halo = null, turn = 0 }) {
  const rotate = turn ? ` transform="rotate(${turn} ${round(x)} ${round(y)})"` : ''
  const outline = halo ? ` stroke="${escapeXml(halo)}" stroke-width="${round(size * 0.35)}" stroke-linejoin="round" paint-order="stroke"` : ''
  return `<text x="${round(x)}" y="${round(y)}" font-size="${round(size)}" font-weight="${weight}" text-anchor="${anchor}" fill="${escapeXml(fill)}"${outline}${rotate}>${escapeXml(content)}</text>`
}

// each room's name, size and area, and the house's width and depth marked along two edges (what the saved picture has too)
function annotationsSvg({ labels, dimensions }, { text: ink, muted, background }, size, labelSize) {
  const out = []
  labels.forEach(({ x, y, lines }) => {
    const step = labelSize * 1.25
    lines.forEach((line, i) => {
      const lineY = y + (i - (lines.length - 1) / 2) * step + labelSize * 0.35
      out.push(text(line, x, lineY, labelSize, { fill: i === 0 ? ink : muted, weight: i === 0 ? 700 : 400, halo: background }))
    })
  })
  const tick = size * 0.5
  dimensions.forEach(({ from, to, text: label, vertical }) => {
    const length = vertical ? Math.abs(to[1] - from[1]) : Math.abs(to[0] - from[0])
    const gap = label.length * size * 0.62 + size * 0.8 // the room the figure takes, so the line stops short of it
    const mid = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]
    const unit = vertical ? [0, Math.sign(to[1] - from[1]) || 1] : [Math.sign(to[0] - from[0]) || 1, 0]
    const at = (point, along) => [point[0] + unit[0] * along, point[1] + unit[1] * along]
    const segments = length > gap * 1.5 ? [[from, at(mid, -gap / 2)], [at(mid, gap / 2), to]] : [[from, to]]
    const path = segments.map(([a, b]) => `M${round(a[0])} ${round(a[1])}L${round(b[0])} ${round(b[1])}`).join('')
    const ends = [from, to].map(([px, py]) => (vertical ? `M${round(px - tick)} ${round(py)}L${round(px + tick)} ${round(py)}` : `M${round(px)} ${round(py - tick)}L${round(px)} ${round(py + tick)}`)).join('')
    out.push(`<path d="${path}${ends}" fill="none" stroke="${escapeXml(muted)}" stroke-width="${round(size * 0.1)}"/>`)
    out.push(text(label, mid[0], mid[1] + size * 0.35, size, { fill: ink, weight: 700, turn: vertical ? -90 : 0 }))
  })
  return out.join('\n')
}

// the plot, as its own layer under the plan: a dashed line round the land with a light tint, and its size written above the top edge.
// Written from the plot itself (not from what the screen draws), in the plan's own pixels like the shapes. `unit` is the one the plan is shown in.
function plotSvg(plot, unit, size, { background }, dark) {
  const { line, tint, tintOpacity } = dark ? PLOT_COLORS.dark : PLOT_COLORS.light
  const x = plot.x * SCALE + PADDING
  const y = plot.y * SCALE + PADDING
  const width = plot.width * SCALE
  const height = plot.height * SCALE
  const label = plotLabelText(plot, unit)
  const labelWidth = label.length * size * 0.62 + size * 1.2
  const labelHeight = size * 1.6
  const middle = x + width / 2
  const labelY = y - size * 1.5
  return [
    `<g id="plot" data-plot-metres="${round(plot.x, 3)},${round(plot.y, 3)},${round(plot.width, 3)},${round(plot.height, 3)}" data-plot-area-m2="${round(plotArea(plot), 2)}">`,
    `<rect x="${round(x)}" y="${round(y)}" width="${round(width)}" height="${round(height)}" fill="${escapeXml(tint)}" fill-opacity="${tintOpacity}" stroke="none"/>`,
    `<rect x="${round(x)}" y="${round(y)}" width="${round(width)}" height="${round(height)}" fill="none" stroke="${escapeXml(line)}" stroke-width="${round(size * 0.16)}" stroke-dasharray="${round(size * 1.1)} ${round(size * 0.7)}"/>`,
    `<rect x="${round(middle - labelWidth / 2)}" y="${round(labelY - labelHeight / 2)}" width="${round(labelWidth)}" height="${round(labelHeight)}" fill="${escapeXml(background)}" stroke="${escapeXml(line)}" stroke-width="${round(size * 0.08)}"/>`,
    text(label, middle, labelY + size * 0.35, size, { fill: line, weight: 700 }),
    '</g>',
  ].join('')
}

// the north arrow: a ring, the arrow turned to north, an upright N on the side north is on
function compassSvg(cx, cy, radius, north, { text: ink, muted }) {
  const radians = (north * Math.PI) / 180
  const points = ARROW.map(([x, y]) => `${round(x * radius * 0.8)},${round(y * radius * 0.8)}`).join(' ')
  const reach = radius * 1.65
  return [
    `<g id="north" data-north-degrees="${north}">`,
    `<circle cx="${round(cx)}" cy="${round(cy)}" r="${round(radius)}" fill="none" stroke="${escapeXml(muted)}" stroke-width="${round(radius / 14)}"/>`,
    `<polygon points="${points}" fill="${escapeXml(ink)}" transform="translate(${round(cx)} ${round(cy)}) rotate(${north})"/>`,
    text('N', cx + Math.sin(radians) * reach, cy - Math.cos(radians) * reach + radius * 0.35, radius, { fill: ink, weight: 700 }),
    '</g>',
  ].join('')
}

// -> { svg, scale: N (the drawing is 1:N), widthMm, heightMm }
// `shapes`: the plan's own shapes as SVG elements in plan pixels (konvaToSvg); `rooms`: the rooms on this floor
export function planSvg({ rooms, shapes, unit, north, plot = null, darkMode = false, title, colors }) {
  const extent = withOutsideExtent(withPlotExtent(houseExtent(rooms), plot), rooms) // (the plot, and a car or tree standing outside, are part of what is drawn, so they are framed too)
  const toPx = (metres) => metres * SCALE + PADDING
  const left = toPx(extent.left)
  const top = toPx(extent.top)
  const planWidth = toPx(extent.right) - left
  const planHeight = toPx(extent.bottom) - top
  const innerWidth = planWidth + MARGIN_PX * 2
  const innerHeight = planHeight + MARGIN_PX * 2

  const scale = paperScale(innerWidth / SCALE, innerHeight / SCALE)
  const pxPerMm = (SCALE * scale) / 1000 // plan pixels in a millimetre of paper
  const size = TEXT_MM * pxPerMm
  const small = SMALL_MM * pxPerMm
  const strip = STRIP_MM * pxPerMm

  const x0 = left - MARGIN_PX
  const y0 = top - MARGIN_PX
  const width = innerWidth
  const height = innerHeight + strip
  const stripTop = y0 + innerHeight
  const middle = x0 + width / 2

  const annotations = annotationsSvg(planAnnotations(rooms, { scale: 1, x: 0, y: 0, pixelRatio: 1, sceneScale: SCALE, padding: PADDING }, unit), colors, size, LABEL_MM * pxPerMm)

  // the key under the plan: the scale bar at the left, the title in the middle, north at the right, the small print last
  const key = []
  const bar = scaleBar(SCALE, unit, Math.min(width * 0.3, 90 * pxPerMm))
  const barX = x0 + MARGIN_PX
  const barY = stripTop + size * 2.6
  if (bar) {
    const tick = size * 0.5
    key.push(`<path id="scale-bar" d="M${round(barX)} ${round(barY - tick)}V${round(barY)}H${round(barX + bar.px)}V${round(barY - tick)}" fill="none" stroke="${escapeXml(colors.text)}" stroke-width="${round(size * 0.16)}" data-length="${escapeXml(bar.label)}"/>`)
    key.push(text(bar.label, barX, barY - tick - size * 0.3, size, { fill: colors.text, weight: 700, anchor: 'start' }))
  }
  key.push(text(`Scale 1:${scale} at this file’s own size`, barX, barY + size * 1.35, small, { fill: colors.muted, anchor: 'start' }))
  key.push(text(title, middle, barY, size, { fill: colors.text, weight: 700 }))
  if (north !== null) key.push(compassSvg(x0 + width - MARGIN_PX - size * 1.6, stripTop + size * 2.4, size * 1.3, north, colors))
  const smallPrint = wrapLines(DISCLAIMER, width - MARGIN_PX * 2, (line) => line.length * small * 0.52)
  smallPrint.forEach((line, i) => key.push(text(line, middle, y0 + height - small * 0.9 - (smallPrint.length - 1 - i) * small * 1.35, small, { fill: colors.muted })))

  const widthMm = (width / SCALE) * (1000 / scale)
  const heightMm = (height / SCALE) * (1000 / scale)
  const unitName = (UNIT_OPTIONS.find((option) => option.key === unit)?.label ?? unit).toLowerCase()
  const description = [
    `Floor plan, drawn at 1:${scale}: at the size this file opens at, 1 m of the real plan is ${round(1000 / scale, 3)} mm.`,
    'One unit in this file is one centimetre of the real plan.',
    `Sizes on the drawing are shown in ${unitName}.`,
    north === null ? 'Which way is north was not set.' : `North: ${northText(north)}, measured clockwise from the top of the drawing.`,
    ...(plot ? [`The dashed green line (layer "plot") is the plot: ${plotLabelText(plot, unit).replace('Plot ', '')}.`] : []),
    DISCLAIMER,
  ].join(' ')

  const svg = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${round(width * CM_PER_PX)} ${round(height * CM_PER_PX)}" width="${round(widthMm, 1)}mm" height="${round(heightMm, 1)}mm" font-family="${escapeXml(FONT)}" role="img" aria-labelledby="plan-title plan-desc" data-scale="1:${scale}" data-user-unit="centimetre" data-shown-in="${escapeXml(unit)}">`,
    `<title id="plan-title">${escapeXml(title)}</title>`,
    `<desc id="plan-desc">${escapeXml(description)}</desc>`,
    `<rect width="100%" height="100%" fill="${escapeXml(colors.background)}"/>`,
    `<g transform="scale(${round(CM_PER_PX, 6)}) translate(${round(-x0)} ${round(-y0)})">`,
    ...(plot ? [plotSvg(plot, unit, size, colors, darkMode)] : []),
    `<g id="plan">`,
    ...shapes,
    '</g>',
    `<g id="annotations">`,
    annotations,
    '</g>',
    `<g id="key">`,
    ...key,
    '</g>',
    '</g>',
    '</svg>',
    '',
  ].join('\n')
  return { svg, scale, widthMm, heightMm }
}

// a name for the file on disk: "My floor plan" -> "my-floor-plan.svg"
export function planSvgName(name) {
  const slug = (name ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60)
  return `${slug || 'floor-plan'}.svg`
}
