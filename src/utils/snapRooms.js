// Snapping a room that is being dragged (or one of its edges that is being stretched) while it is dragged, and the guide lines
// that say what it has lined up with. It builds on getSnappedPosition (a room clicks flush against the next room's edge, or
// corner to corner) and adds, for the axes that did not click flush: lining up with another room's edge or middle, and then,
// when the grid is on, the nearest line of the grid. Everything is in metres, on boxes with the room's x, y, width and height
// (for a room turned by a quarter its bounding box, see getRoomAABB). Framework-free for unit testing.
import { SCALE } from '../constants/floorPlan'
import { getSnappedPosition } from './roomGeometry'
import { gridShift, nearestGridLine, tidy } from './snapGrid'

export const ALIGN_PIXELS = 6 // how near, on the screen, an edge has to come before it clicks into line with another room
export const ALIGN_MAX = 0.3 // metres: a zoomed-out plan does not pull from further than this
export const GUIDE_REACH = 4 // metres: only rooms this close (edge to edge) are lined up with, so a house is not full of far-off guides
const SAME_LINE = 0.002 // metres: two lines this close are the same line

// how near, in metres, an edge must come to another room's line to click onto it, at this zoom (1 = a metre is SCALE pixels)
export const alignThreshold = (zoom) => Math.min(ALIGN_MAX, ALIGN_PIXELS / (SCALE * zoom))

// the boxes of `others` that are within GUIDE_REACH of `box` in both directions
export function nearbyBoxes(box, others) {
  return others.filter((o) => {
    const gapX = Math.max(o.x - (box.x + box.width), box.x - (o.x + o.width), 0)
    const gapY = Math.max(o.y - (box.y + box.height), box.y - (o.y + o.height), 0)
    return gapX <= GUIDE_REACH && gapY <= GUIDE_REACH
  })
}

// the smallest move (within `threshold`) that puts the start, middle or end of the span [from, to] on the start, middle or
// end of one of `spans` (start to start, end to end, middle to middle, or start to end: flush), or null when none is near
function alignShift(from, to, spans, threshold) {
  let best = null
  const middle = (from + to) / 2
  spans.forEach(({ start, end }) => {
    const moves = [start - from, end - to, (start + end) / 2 - middle, end - from, start - to]
    moves.forEach((move) => {
      if (Math.abs(move) <= threshold && (best === null || Math.abs(move) < Math.abs(best) - 1e-9)) best = move
    })
  })
  return best
}

const spansAlong = (axis, boxes) => boxes.map((o) => (axis === 'x' ? { start: o.x, end: o.x + o.width } : { start: o.y, end: o.y + o.height }))

// The lines of a box that are worth looking for guides on: where its edges and its middle are, one entry for each.
// `axis` 'x' is a vertical line (at that x), 'y' a horizontal one.
export function boxLines(box) {
  return [
    { axis: 'x', at: box.x, kind: 'edge' },
    { axis: 'x', at: box.x + box.width, kind: 'edge' },
    { axis: 'x', at: box.x + box.width / 2, kind: 'middle' },
    { axis: 'y', at: box.y, kind: 'edge' },
    { axis: 'y', at: box.y + box.height, kind: 'edge' },
    { axis: 'y', at: box.y + box.height / 2, kind: 'middle' },
  ]
}

// -> [{ axis, at, from, to }]: for each of the box's lines that another room has a line on too (an edge on an edge, a middle on
// a middle), the line to draw: where it is, and the stretch from the first to the last room it runs along
export function findGuides(box, others, lines = boxLines(box)) {
  const guides = []
  lines.forEach(({ axis, at, kind }) => {
    let from = axis === 'x' ? box.y : box.x
    let to = axis === 'x' ? box.y + box.height : box.x + box.width
    let met = false
    others.forEach((o) => {
      const start = axis === 'x' ? o.x : o.y
      const size = axis === 'x' ? o.width : o.height
      const marks = kind === 'edge' ? [start, start + size] : [start + size / 2]
      if (!marks.some((mark) => Math.abs(mark - at) <= SAME_LINE)) return
      met = true
      const side = axis === 'x' ? o.y : o.x
      from = Math.min(from, side)
      to = Math.max(to, side + (axis === 'x' ? o.height : o.width))
    })
    if (met) guides.push({ axis, at: tidy(at), from: tidy(from), to: tidy(to) })
  })
  return guides
}

// -> { x, y, xSnapped, ySnapped, guides } for a room of this `size` (width, height) dragged to `position` (its top-left),
// given the boxes of the other rooms and `step`, the grid's step in metres (null with the grid off). Along each axis:
// flush against a room's edge first (as ever), else lined up with a room within `threshold`, else on the grid, else free.
export function snapMove(size, position, others, { step = null, threshold = ALIGN_MAX } = {}) {
  const { width, height } = size // (a box with an x and a y of its own can be given as the size: they are not used)
  const flush = getSnappedPosition({ width, height }, others, position.x, position.y)
  const near = nearbyBoxes({ x: position.x, y: position.y, width, height }, others)
  // one axis: left as it clicked flush, else lined up with a room, else on the grid
  const settle = (axis, from, size, snapped) => {
    if (snapped) return [from, snapped]
    const move = alignShift(from, from + size, spansAlong(axis, near), threshold) ?? (step ? gridShift(from, from + size, step) : null)
    return move === null ? [from, snapped] : [tidy(from + move), true]
  }
  const [x, xSnapped] = settle('x', flush.x, width, flush.xSnapped)
  const [y, ySnapped] = settle('y', flush.y, height, flush.ySnapped)

  const placed = { x, y, width, height }
  return { x, y, xSnapped, ySnapped, guides: findGuides(placed, nearbyBoxes(placed, others)) }
}

// -> { at, snapped }: where an edge being stretched to `at` (in metres, along `axis`) lands. `box` is the room being stretched
// (its position before this edge moved), `others` the boxes of the other rooms: the edge clicks onto the edge of a room
// within `threshold` first, else onto the grid, else it is left as it is.
export function snapEdge(axis, at, box, others, { step = null, threshold = ALIGN_MAX } = {}) {
  const lines = spansAlong(axis, nearbyBoxes(box, others)).flatMap(({ start, end }) => [start, end])
  let best = null
  lines.forEach((line) => {
    if (Math.abs(line - at) <= threshold && (best === null || Math.abs(line - at) < Math.abs(best - at))) best = line
  })
  if (best !== null) return { at: tidy(best), snapped: true }
  if (step) return { at: nearestGridLine(at, step), snapped: true }
  return { at, snapped: false }
}

// whether two lists of guides are the same drawing, so that a drag which has not changed them need not redraw them
export function sameGuides(a, b) {
  if (a === b) return true
  if (!a || !b || a.length !== b.length) return false
  return a.every((guide, i) => guide.axis === b[i].axis && guide.at === b[i].at && guide.from === b[i].from && guide.to === b[i].to)
}

export const NO_GUIDES = []
