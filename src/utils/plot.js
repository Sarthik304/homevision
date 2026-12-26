// The plot: the piece of land the house stands on, as a rectangle. It belongs to the design (like north), in metres, written on
// the same plan as the rooms: `x` and `y` are its top-left corner, `width` runs left to right and `height` top to bottom (it
// is the plot's depth). `null` means no plot was set, which is what every plan made before plots existed has: such a plan
// looks and measures exactly as it did.
//
// This file is the thinking (cleaning, the open space left over, which rooms stick out, the writing); PlotBoundary.jsx draws the
// line on the 2D plan, Plot3D.jsx the ground in 3D, and PlotCard.jsx / AreaSummary.jsx show the figures.
import { levelCount, levelName, levelOf } from '../constants/levels'
import { METERS_PER_FOOT, roundDisplayLength } from './units'
import { areaText, houseAreas } from './areas'
import { houseExtent, localEdges, roomExtent } from './dimensionLines'
import { roomPointToHouse } from './sharedWalls'

export const MIN_PLOT_SIDE = 1 // metres: the smallest a plot can be, on either side
export const MAX_PLOT_SIDE = 1000
const MAX_OFFSET = 100000 // metres: how far from the plan's corner the plot's own corner may be
export const PLOT_TOLERANCE = 0.01 // metres: a room this far over the line (a rounding error) still counts as inside

const isNumber = (value) => typeof value === 'number' && Number.isFinite(value)
const toMillimetres = (value) => Math.round(value * 1000) / 1000

// what the plot looks like, on the plan and in 3D (light and dark pages)
export const PLOT_COLORS = {
  light: { line: '#2F7D46', tint: '#2F7D46', tintOpacity: 0.07, ground: '#9BC48A', kerb: '#F2EEE4' },
  dark: { line: '#6FCF8A', tint: '#6FCF8A', tintOpacity: 0.09, ground: '#4B6B45', kerb: '#D9D6CC' },
}

// a side a person (or a file) gave, kept inside what a plot can be
export const clampPlotSide = (metres) => Math.min(MAX_PLOT_SIDE, Math.max(MIN_PLOT_SIDE, isNumber(metres) ? metres : MIN_PLOT_SIDE))

// -> { x, y, width, height } in metres (to the millimetre) for anything that can be read as a plot, else null. Sides outside what a
// plot can be are kept to it; a plot with no size at all is not a plot.
export function cleanPlot(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null
  const { x, y, width, height } = value
  if (![x, y, width, height].every(isNumber) || width <= 0 || height <= 0) return null
  const offset = (n) => toMillimetres(Math.min(MAX_OFFSET, Math.max(-MAX_OFFSET, n)))
  return { x: offset(x), y: offset(y), width: toMillimetres(clampPlotSide(width)), height: toMillimetres(clampPlotSide(height)) }
}

// whether two plots (or two "no plot") are the same plot
export function samePlot(a, b) {
  if (!a || !b) return !a && !b
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height
}

export const plotArea = (plot) => plot.width * plot.height

// the plot's four sides, as the plan's own measurements (like houseExtent)
export const plotBox = (plot) => ({ left: plot.x, right: plot.x + plot.width, top: plot.y, bottom: plot.y + plot.height })

// the box round the house and the plot together (either may be missing; null when both are)
export function withPlotExtent(extent, plot) {
  if (!plot) return extent
  const box = plotBox(plot)
  if (!extent) return box
  return { left: Math.min(extent.left, box.left), right: Math.max(extent.right, box.right), top: Math.min(extent.top, box.top), bottom: Math.max(extent.bottom, box.bottom) }
}

// ---- starting a plot

// a blank plot is given the size most people mean by "a plot": 30 x 40 ft (9 x 12 m on a metric plan), centred on `centre`
export function blankPlot(unit, centre = { x: 0, y: 0 }) {
  const [width, height] = unit === 'm' ? [9, 12] : [30 * METERS_PER_FOOT, 40 * METERS_PER_FOOT]
  return cleanPlot({ x: centre.x - width / 2, y: centre.y - height / 2, width, height })
}

// a plot round the house, for a first guess: room to walk round it, rounded up to a size people say out loud (a whole 5 ft, or 1 m),
// the house in the middle. Falls back to a blank plot's size for an empty plan.
export function suggestPlot(rooms, unit, centre = { x: 0, y: 0 }) {
  const house = houseExtent(rooms)
  if (!house) return blankPlot(unit, centre)
  const [step, margin] = unit === 'm' ? [1, 1] : [5 * METERS_PER_FOOT, 3 * METERS_PER_FOOT]
  const up = (length) => Math.ceil((length + margin * 2) / step - 1e-9) * step
  const width = up(house.right - house.left)
  const height = up(house.bottom - house.top)
  return cleanPlot({ x: (house.left + house.right) / 2 - width / 2, y: (house.top + house.bottom) / 2 - height / 2, width, height })
}

// the same plot moved so the house is in the middle of it (the plot's size is kept)
export function centrePlotOnHouse(plot, rooms) {
  const house = houseExtent(rooms)
  if (!plot || !house) return plot
  return cleanPlot({ ...plot, x: (house.left + house.right) / 2 - plot.width / 2, y: (house.top + house.bottom) / 2 - plot.height / 2 })
}

// how far the house is from each side of the plot, in metres ({ left, right, top, bottom }; below zero is over the line), or null
// for a plan with no rooms
export function plotGaps(plot, rooms) {
  const house = houseExtent(rooms)
  if (!plot || !house) return null
  const box = plotBox(plot)
  return { left: house.left - box.left, right: box.right - house.right, top: house.top - box.top, bottom: box.bottom - house.bottom }
}

// ---- what is on the plot

// how far a room reaches past the plot's sides (turned rooms by where their corners really are): the biggest of the four
const overshoot = (room, box) => {
  const e = roomExtent(room)
  return Math.max(box.left - e.left, e.right - box.right, box.top - e.top, e.bottom - box.bottom)
}

// the rooms (every floor) that stick out past the plot: [{ id, name, level, by }] by metres, the worst first
export function roomsOutsidePlot(rooms, plot) {
  if (!plot) return []
  const box = plotBox(plot)
  return rooms
    .map((room) => ({ id: room.id, name: room.name, level: levelOf(room), by: overshoot(room, box) }))
    .filter((room) => room.by > PLOT_TOLERANCE)
    .sort((a, b) => b.by - a.by)
}

// a polygon cut down to a box (Sutherland-Hodgman): the part of it inside
function clipToBox(points, box) {
  const edges = [
    [(p) => p.x >= box.left, (a, b) => ({ x: box.left, y: a.y + ((b.y - a.y) * (box.left - a.x)) / (b.x - a.x) })],
    [(p) => p.x <= box.right, (a, b) => ({ x: box.right, y: a.y + ((b.y - a.y) * (box.right - a.x)) / (b.x - a.x) })],
    [(p) => p.y >= box.top, (a, b) => ({ y: box.top, x: a.x + ((b.x - a.x) * (box.top - a.y)) / (b.y - a.y) })],
    [(p) => p.y <= box.bottom, (a, b) => ({ y: box.bottom, x: a.x + ((b.x - a.x) * (box.bottom - a.y)) / (b.y - a.y) })],
  ]
  return edges.reduce((polygon, [inside, cross]) => {
    const out = []
    polygon.forEach((current, i) => {
      const before = polygon[(i + polygon.length - 1) % polygon.length]
      if (inside(current)) {
        if (!inside(before)) out.push(cross(before, current))
        out.push(current)
      } else if (inside(before)) {
        out.push(cross(before, current))
      }
    })
    return out
  }, points)
}

const polygonArea = (points) => Math.abs(points.reduce((sum, p, i) => sum + (p.x * points[(i + 1) % points.length].y - points[(i + 1) % points.length].x * p.y), 0)) / 2

// the room's outline in house metres
const outline = (room) => localEdges(room).map((edge) => roomPointToHouse(room, edge.from.x, edge.from.y))

// the share (0 to 1) of the ground floor's rooms that stands on the plot
function shareOnPlot(groundRooms, plot) {
  const box = plotBox(plot)
  let whole = 0
  let inside = 0
  groundRooms.forEach((room) => {
    const points = outline(room)
    whole += polygonArea(points)
    inside += polygonArea(clipToBox(points, box))
  })
  return whole > 0 ? Math.min(1, inside / whole) : 1
}

// What the plot says about the house, in square metres, or null for no plot. `groundBuiltUp` is the ground floor's built-up area (the
// figure the Area card gives for it): how much of the land the house covers. Rooms are measured to the middle of their walls, so a house
// drawn right up to the plot line counts as inside it (its walls' outer half reaches past the line, which is not counted as extra).
//   plot       the plot's area
//   builtUp    the ground floor's built-up area that stands on the plot: all of it unless a room sticks out, and never more than the plot
//   open       the land left over outside the house: parking, garden. Never below zero.
//   coverage   builtUp as a share of the plot (0 to 1)
//   outside    the rooms that stick out past the plot (see roomsOutsidePlot)
export function plotFigures(rooms, plot, groundBuiltUp) {
  if (!plot) return null
  const area = plotArea(plot)
  const outside = roomsOutsidePlot(rooms, plot)
  const ground = rooms.filter((room) => levelOf(room) === 0)
  const share = outside.some((room) => room.level === 0) ? shareOnPlot(ground, plot) : 1
  const builtUp = Math.min(area, groundBuiltUp * share)
  return { plot: area, builtUp, open: Math.max(0, area - builtUp), coverage: area > 0 ? builtUp / area : 0, outside }
}

// ---- the writing

// a length of the plot in the plan's unit, to a tenth (a whole number shows as one; a sliver too small for a tenth gets two places)
const lengthNumber = (metres, unit) => {
  const tenth = roundDisplayLength(metres, unit, 1)
  return tenth === 0 && metres > 0 ? roundDisplayLength(metres, unit, 2) : tenth
}

// "30 ft"
export const plotLengthText = (metres, unit) => `${lengthNumber(metres, unit)} ${unit}`

// "30 × 40 ft"
export const plotSizeText = (plot, unit) => `${lengthNumber(plot.width, unit)} × ${lengthNumber(plot.height, unit)} ${unit}`

// what is written on the plot itself
export const plotLabelText = (plot, unit) => `Plot ${plotSizeText(plot, unit)}`

// "52%" (and "<1%" for a sliver, so a plot with something on it never reads as nothing)
export const percentText = (share) => (share > 0 && share < 0.005 ? '<1%' : `${Math.round(share * 100)}%`)

const MOST_WARNINGS = 4 // how many rooms are named when many stick out

// "Bedroom 2 is outside the plot by 0.3 m." for each room that sticks out (the floor is named when the house has several)
export function outsideMessages(outside, rooms, unit) {
  const several = levelCount(rooms) > 1
  const all = outside.map(({ name, level, by }) => `${name || 'A room'}${several ? ` (${levelName(level)})` : ''} is outside the plot by ${plotLengthText(by, unit)}.`)
  if (all.length <= MOST_WARNINGS + 1) return all
  const more = all.length - MOST_WARNINGS // (a long list would push everything else off the card, so the rest are counted)
  return [...all.slice(0, MOST_WARNINGS), `And ${more} more rooms are outside the plot.`]
}

// The rows the Area card and the printed sheet show for a plot, from the figures: [{ key, label, value, note }]
export function plotRows(figures, unit) {
  if (!figures) return []
  const none = (squareMetres) => (squareMetres > 0.005 ? areaText(squareMetres, unit) : 'None')
  return [
    { key: 'plot', label: 'Plot area', value: areaText(figures.plot, unit), note: null },
    { key: 'built', label: 'Built-up on the ground floor', value: none(figures.builtUp), note: figures.builtUp > 0 ? `${percentText(figures.coverage)} of the plot` : null },
    { key: 'open', label: 'Open space outside', value: none(figures.open), note: figures.open > 0 ? `${percentText(figures.open / figures.plot)} of the plot` : 'The house fills the plot' },
  ]
}

// everything the Area card and the printed sheet say about the plot: { figures, rows, warnings }, or null for no plot. `areas` is
// houseAreas(rooms) when the caller already has it.
export function plotSummary(rooms, plot, unit, areas = houseAreas(rooms)) {
  const figures = plotFigures(rooms, plot, areas.floors[0]?.builtUp ?? 0)
  if (!figures) return null
  return { figures, rows: plotRows(figures, unit), warnings: outsideMessages(figures.outside, rooms, unit) }
}

// ---- onto a picture (the saved PNG and the printed sheet)

// where the plot's name goes on a picture, in its own pixels: just above the middle of the plot's top edge. `view` is as for
// planAnnotations in planSheet.js
export function plotLabelOnPicture(plot, view, unit) {
  if (!plot) return null
  const toX = (metres) => ((metres * view.sceneScale + view.padding) * view.scale + view.x) * view.pixelRatio
  const toY = (metres) => ((metres * view.sceneScale + view.padding) * view.scale + view.y) * view.pixelRatio
  return { x: toX(plot.x + plot.width / 2), y: toY(plot.y) - 13 * view.pixelRatio, text: plotLabelText(plot, unit) }
}

// draws it: a small pill with the words in it
export function paintPlotLabel(ctx, label, { background, line }, pixelRatio = 2) {
  if (!label) return
  const size = 11 * pixelRatio
  ctx.save()
  ctx.font = `700 ${size}px sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const width = ctx.measureText(label.text).width + 14 * pixelRatio
  const height = 18 * pixelRatio
  ctx.fillStyle = background
  ctx.globalAlpha = 0.9
  ctx.fillRect(label.x - width / 2, label.y - height / 2, width, height)
  ctx.globalAlpha = 1
  ctx.strokeStyle = line
  ctx.lineWidth = pixelRatio
  ctx.strokeRect(label.x - width / 2, label.y - height / 2, width, height)
  ctx.fillStyle = line
  ctx.fillText(label.text, label.x, label.y)
  ctx.restore()
}
