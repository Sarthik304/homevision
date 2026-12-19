// Stairs: a flight in a room that climbs to the floor above. A stair is { id, x, y, width, length, direction,
// turn? } — `x`/`y` are where its footprint's top-left corner is, in metres from the room's own top-left,
// `width` is across the flight, `length` along it, and `direction` ('n' | 'e' | 's' | 'w') is the way it
// RISES (toward the top / right / bottom / left of the plan). A straight stair's footprint is width x length
// for n/s and length x width for e/w.
// With `turn` the stair has two flights and a landing, half the storey's risers in each:
//   'left' | 'right' — L-shaped: a first flight of `length` going `direction`, a square landing (width x width) at
//     its head, then a second flight of `length` going off to the side it turns to. Its footprint is a
//     (length + width) square, L-shaped inside it.
//   'u-left' | 'u-right' — U-shaped: the second flight comes back alongside the first, on that side, the landing
//     joining the two (2 x width wide). Its footprint is 2 x width across and length + width along.
// Everything is described as PARTS — flights and landings, each a rectangle with a heading and the height it
// starts and ends at — so the drawing, the openings and the walkthrough all work from the same shape.
// Stairs work in rooms that aren't rotated. Framework-free, for testing.
import { STOREY_HEIGHT, levelOf } from '../constants/levels'
import { roomPointFromHouse, roomPointToHouse } from './sharedWalls'

export const STAIR_STEPS = 18 // risers per flight: about 18 cm each over a 3.2 m storey
export const STAIR_RISER = STOREY_HEIGHT / STAIR_STEPS
export const MIN_STAIR_WIDTH = 0.6
export const MAX_STAIR_WIDTH = 3
export const MIN_STAIR_LENGTH = 1.5
export const MAX_STAIR_LENGTH = 10
export const STAIR_DIRECTIONS = ['n', 'e', 's', 'w']
export const MAX_TURNED_LENGTH = 5 // each flight of an L-shaped stair
export const STAIR_TURNS = ['left', 'right', 'u-left', 'u-right']
export const DEFAULT_STAIR = { width: 1, length: 4.5, direction: 'n' }

export const stairTurn = (stair) => (STAIR_TURNS.includes(stair.turn) ? stair.turn : null)
const isU = (turn) => turn === 'u-left' || turn === 'u-right'
const turnsRight = (turn) => turn === 'right' || turn === 'u-right'

// the way each direction points on the plan (y grows downward)
const HEADING = { n: { x: 0, y: -1 }, e: { x: 1, y: 0 }, s: { x: 0, y: 1 }, w: { x: -1, y: 0 } }
export const stairHeading = (direction) => HEADING[direction] ?? HEADING.n

// footprint size on the plan
export function stairSize(stair) {
  const turn = stairTurn(stair)
  if (turn) {
    const along = stair.length + stair.width
    if (!isU(turn)) return { w: along, h: along }
    return stair.direction === 'e' || stair.direction === 'w' ? { w: along, h: 2 * stair.width } : { w: 2 * stair.width, h: along }
  }
  const alongX = stair.direction === 'e' || stair.direction === 'w'
  return { w: alongX ? stair.length : stair.width, h: alongX ? stair.width : stair.length }
}

// a stair of the default size and direction, placed in the middle of `room` (shrunk to fit a small room)
export function newStair(room, id) {
  const length = Math.max(MIN_STAIR_LENGTH, Math.min(DEFAULT_STAIR.length, room.height - 0.4))
  const stair = { id, ...DEFAULT_STAIR, length, x: 0, y: 0 }
  const { w, h } = stairSize(stair)
  return { ...stair, x: Math.max(0, (room.width - w) / 2), y: Math.max(0, (room.height - h) / 2) }
}

// the footprint in house coordinates: { x0, y0, x1, y1 }
export function stairRect(room, stair) {
  const { w, h } = stairSize(stair)
  const x0 = room.x + stair.x
  const y0 = room.y + stair.y
  return { x0, y0, x1: x0 + w, y1: y0 + h }
}

// ---- the parts of a stair: flights (with a heading) and landings (flat, no heading)
// Each part is a rectangle { x0, y0, x1, y1 } with `heading`, `from`/`to` (how far up the storey it starts and
// ends, 0 to 1) and `steps` (risers in it). Straight stairs are one flight.
const QUARTER_TURN = { n: 'e', e: 's', s: 'w', w: 'n' } // clockwise on the plan
const MIRROR = { n: 'n', s: 's', e: 'w', w: 'e' }
const QUARTERS = { n: 0, e: 1, s: 2, w: 3 }

// in metres from the footprint's own top-left
export function stairParts(stair) {
  const { width, length, direction } = stair
  const turn = stairTurn(stair)
  if (!turn) {
    const { w, h } = stairSize(stair)
    return [{ x0: 0, y0: 0, x1: w, y1: h, heading: direction, from: 0, to: 1, steps: STAIR_STEPS }]
  }
  const half = STAIR_STEPS / 2
  // drawn going north and turning left (west); mirrored and turned from there. `box` is the footprint it is drawn in
  const along = length + width
  const u = isU(turn)
  const box = u ? { w: 2 * width, h: along } : { w: along, h: along }
  const northLeft = u
    ? [
        { x0: width, y0: width, x1: 2 * width, y1: along, heading: 'n', from: 0, to: 0.5, steps: half },
        { x0: 0, y0: 0, x1: 2 * width, y1: width, heading: null, from: 0.5, to: 0.5, steps: 0 },
        { x0: 0, y0: width, x1: width, y1: along, heading: 's', from: 0.5, to: 1, steps: half },
      ]
    : [
        { x0: along - width, y0: width, x1: along, y1: along, heading: 'n', from: 0, to: 0.5, steps: half },
        { x0: along - width, y0: 0, x1: along, y1: width, heading: null, from: 0.5, to: 0.5, steps: 0 },
        { x0: 0, y0: 0, x1: along - width, y1: width, heading: 'w', from: 0.5, to: 1, steps: half },
      ]
  const mirrored = (part, w) => ({ ...part, x0: w - part.x1, x1: w - part.x0, heading: part.heading && MIRROR[part.heading] })
  const quarterTurned = (part, h) => ({ ...part, x0: h - part.y1, y0: part.x0, x1: h - part.y0, y1: part.x1, heading: part.heading && QUARTER_TURN[part.heading] })
  return northLeft.map((part) => {
    let placed = turnsRight(turn) ? mirrored(part, box.w) : part
    let { h } = box
    let { w } = box
    for (let quarter = 0; quarter < QUARTERS[direction]; quarter++) {
      placed = quarterTurned(placed, h)
      ;[w, h] = [h, w]
    }
    return placed
  })
}

// the parts in house coordinates
export function stairFlights(room, stair) {
  const dx = room.x + stair.x
  const dy = room.y + stair.y
  return stairParts(stair).map((part) => ({ ...part, x0: part.x0 + dx, y0: part.y0 + dy, x1: part.x1 + dx, y1: part.y1 + dy }))
}

export const insideRect = (rect, px, py) => px >= rect.x0 && px <= rect.x1 && py >= rect.y0 && py <= rect.y1

// how far along a flight a point is: 0 at its foot, 1 at its head, clamped
export function partProgress(part, px, py) {
  const heading = stairHeading(part.heading)
  const length = heading.x !== 0 ? part.x1 - part.x0 : part.y1 - part.y0
  const along = heading.x !== 0 ? (heading.x > 0 ? px - part.x0 : part.x1 - px) : heading.y > 0 ? py - part.y0 : part.y1 - py
  return Math.max(0, Math.min(1, along / length))
}

// how far along a straight stair (or the first flight of a turned one) a point is (house coordinates)
export const stairProgress = (room, stair, px, py) => partProgress(stairFlights(room, stair)[0], px, py)

// how high above the floor the stair's surface is at (px, py), or null off the stair: a smooth ramp up a
// flight, flat on a landing — for walking
export function heightOnFlights(flights, px, py) {
  const part = flights.find((flight) => insideRect(flight, px, py))
  if (!part) return null
  const climbed = part.heading ? partProgress(part, px, py) * (part.to - part.from) : 0
  return (part.from + climbed) * STOREY_HEIGHT
}
export const stairRampHeight = (room, stair, px, py) => heightOnFlights(stairFlights(room, stair), px, py)

// how long each flight of a turned stair may be in `room`: what fits along the way it climbs
function maxTurnedLength(room, width, direction, turn) {
  const alongX = direction === 'e' || direction === 'w'
  const roomAlong = isU(turn) ? (alongX ? room.width : room.height) : Math.min(room.width, room.height)
  return Math.max(MIN_STAIR_LENGTH, Math.min(MAX_TURNED_LENGTH, roomAlong - width))
}

// a stair brought back within its limits and inside its room: sizes kept in range, footprint kept in the room
export function clampStair(room, stair) {
  const turn = stairTurn(stair)
  const direction = STAIR_DIRECTIONS.includes(stair.direction) ? stair.direction : DEFAULT_STAIR.direction
  const across = direction === 'e' || direction === 'w' ? room.height : room.width
  // a U-shaped stair is two flights wide, and each flight of a turned stair is also held to what its room can take
  const widest = isU(turn) ? Math.max(MIN_STAIR_WIDTH, Math.min(MAX_STAIR_WIDTH, across / 2)) : MAX_STAIR_WIDTH
  const width = Math.max(MIN_STAIR_WIDTH, Math.min(widest, stair.width))
  const maxLength = turn ? maxTurnedLength(room, width, direction, turn) : MAX_STAIR_LENGTH
  const length = Math.max(MIN_STAIR_LENGTH, Math.min(maxLength, stair.length))
  const { w, h } = stairSize({ width, length, direction, turn })
  const clamped = {
    ...stair,
    width,
    length,
    direction,
    x: Math.max(0, Math.min(room.width - w, stair.x)),
    y: Math.max(0, Math.min(room.height - h, stair.y)),
  }
  if (turn) clamped.turn = turn
  else delete clamped.turn
  return clamped
}

// can this room take the stair with that turn (a landing and two flights)? With no turn: a straight one
export function canTurn(room, stair, turn = 'left') {
  const alongX = stair.direction === 'e' || stair.direction === 'w'
  if (isU(turn)) return MIN_STAIR_LENGTH + stair.width <= (alongX ? room.width : room.height) && 2 * stair.width <= (alongX ? room.height : room.width)
  return MIN_STAIR_LENGTH + stair.width <= Math.min(room.width, room.height)
}

// what changes when a stair is made straight or turned (`turn` is one of STAIR_TURNS or null): a turned stair's
// flights are each about half the straight run, and the other way round
export function reshapeStair(room, stair, turn) {
  if (turn === stairTurn(stair)) return {}
  const clamp = (v, max) => Math.max(MIN_STAIR_LENGTH, Math.min(max, v))
  if (!turn) {
    const along = stair.direction === 'e' || stair.direction === 'w' ? room.width : room.height
    return { turn: null, length: clamp(stair.length * 2, Math.min(MAX_STAIR_LENGTH, along)) }
  }
  const fits = maxTurnedLength(room, stair.width, stair.direction, turn)
  return { turn, length: clamp(stairTurn(stair) ? stair.length : stair.length / 2, fits) }
}

// Every stair in the house as { level, room, stair, rect, flights, turn, unturn } — where it starts, its footprint, and
// its parts. A stair in a turned room is described in the room's own frame (the plan as it would be if the room were
// not turned: `flights` are in those coordinates, like every other room's are in house coordinates); `turn` and
// `unturn` carry a point from that frame to the house and back, and are null for a room that isn't turned.
export function allStairs(rooms) {
  return rooms.flatMap((room) => {
    const about = turnAbout(room)
    return (room.stairs ?? []).map((stair) => {
      const rect = stairRect(room, stair)
      const corners = about ? [about.turn(rect.x0, rect.y0), about.turn(rect.x1, rect.y0), about.turn(rect.x1, rect.y1), about.turn(rect.x0, rect.y1)] : null
      return {
        level: levelOf(room),
        room,
        stair,
        rect: corners ? { x0: Math.min(...corners.map((c) => c.x)), y0: Math.min(...corners.map((c) => c.y)), x1: Math.max(...corners.map((c) => c.x)), y1: Math.max(...corners.map((c) => c.y)) } : rect,
        flights: stairFlights(room, stair),
        turn: about?.turn ?? null,
        unturn: about?.unturn ?? null,
      }
    })
  })
}

// a room's turn about its middle, as functions on points in the room's frame (see allStairs); null when it isn't turned
function turnAbout(room) {
  if (!room.rotation) return null
  const theta = (room.rotation * Math.PI) / 180
  const cos = Math.cos(theta)
  const sin = Math.sin(theta)
  const cx = room.x + room.width / 2
  const cy = room.y + room.height / 2
  return {
    turn: (x, y) => ({ x: cx + (x - cx) * cos - (y - cy) * sin, y: cy + (x - cx) * sin + (y - cy) * cos }),
    unturn: (x, y) => ({ x: cx + (x - cx) * cos + (y - cy) * sin, y: cy - (x - cx) * sin + (y - cy) * cos }),
  }
}

// ---- openings: the outline of the ground some rectangles cover
const snap = (v) => Math.round(v * 1e6) / 1e6

// The outline(s) of the ground covered by axis-aligned rectangles { x0, y0, x1, y1 } (only the part inside
// `within`, if given): lists of {x, y} corner points, one per separate piece. Holes in the middle are dropped.
export function unionOutlines(rects, within = null) {
  const all = within ? [...rects, ...within] : rects
  const unique = (values) => [...new Set(values.map(snap))].sort((a, b) => a - b)
  const xs = unique(all.flatMap((r) => [r.x0, r.x1]))
  const ys = unique(all.flatMap((r) => [r.y0, r.y1]))
  const covers = (list, cx, cy) => list.some((r) => snap(r.x0) < cx && cx < snap(r.x1) && snap(r.y0) < cy && cy < snap(r.y1))
  const filled = xs.slice(0, -1).map((x, i) => ys.slice(0, -1).map((y, j) => {
    const cx = (x + xs[i + 1]) / 2
    const cy = (y + ys[j + 1]) / 2
    return covers(rects, cx, cy) && (!within || covers(within, cx, cy))
  }))
  const at = (i, j) => Boolean(filled[i]?.[j])

  // the edges of the filled cells that face an empty one, all running the same way round
  const next = new Map() // 'x,y' -> [end points]
  const key = (x, y) => `${x},${y}`
  const link = (ax, ay, bx, by) => {
    const from = key(ax, ay)
    next.set(from, [...(next.get(from) ?? []), { x: bx, y: by }])
  }
  filled.forEach((column, i) =>
    column.forEach((isFilled, j) => {
      if (!isFilled) return
      if (!at(i, j - 1)) link(xs[i], ys[j], xs[i + 1], ys[j])
      if (!at(i + 1, j)) link(xs[i + 1], ys[j], xs[i + 1], ys[j + 1])
      if (!at(i, j + 1)) link(xs[i + 1], ys[j + 1], xs[i], ys[j + 1])
      if (!at(i - 1, j)) link(xs[i], ys[j + 1], xs[i], ys[j])
    })
  )

  const loops = []
  for (const [start, targets] of next) {
    while (targets.length > 0) {
      const [sx, sy] = start.split(',').map(Number)
      const loop = [{ x: sx, y: sy }]
      let to = targets.shift()
      while (to && key(to.x, to.y) !== start) {
        loop.push(to)
        to = next.get(key(to.x, to.y))?.shift()
      }
      loops.push(loop)
    }
  }

  const area = (loop) => loop.reduce((sum, p, i) => sum + p.x * loop[(i + 1) % loop.length].y - loop[(i + 1) % loop.length].x * p.y, 0) / 2
  const straightened = (loop) =>
    loop.filter((p, i) => {
      const before = loop[(i + loop.length - 1) % loop.length]
      const after = loop[(i + 1) % loop.length]
      return Math.abs((p.x - before.x) * (after.y - p.y) - (p.y - before.y) * (after.x - p.x)) > 1e-9
    })
  return loops.filter((loop) => area(loop) > 0).map(straightened)
}

// the floor of a room as rectangles, in metres from its top-left (an L-shaped room has its top-right corner cut away)
function floorRects(room) {
  if (room.shape !== 'L') return [{ x0: 0, y0: 0, x1: room.width, y1: room.height }]
  const left = room.width - room.notchWidth
  return [
    { x0: 0, y0: 0, x1: left, y1: room.height },
    { x0: left, y0: room.notchHeight, x1: room.width, y1: room.height },
  ]
}

const shifted = (rect, dx, dy) => ({ x0: rect.x0 - dx, y0: rect.y0 - dy, x1: rect.x1 - dx, y1: rect.y1 - dy })

// The openings stairs make in the floor of `room`, as outlines (lists of {x, y} points, in metres from the
// room's top-left) ready to cut out of it: the stairs of the floor below that come up through it, wherever
// the room has floor — so an L-shaped room's notch is left alone, and an L-shaped stair's opening is an L.
export function stairwellOutlines(rooms, room) {
  const level = levelOf(room)
  if (level === 0) return []
  const below = allStairs(rooms).filter((s) => s.level === level - 1)
  if (!room.rotation && below.every((s) => !s.room.rotation)) {
    const rects = below.flatMap((s) => s.flights).map((part) => shifted(part, room.x, room.y))
    return unionOutlines(rects, floorRects(room))
  }
  // a turned room is involved: each stair's outline is carried from the room it is in, through the house, into this
  // room's frame, and cut to this room's outline (as a rectangle: a notch in an L-shaped room is not taken out)
  const box = [{ x: 0, y: 0 }, { x: room.width, y: 0 }, { x: room.width, y: room.height }, { x: 0, y: room.height }]
  return below.flatMap((s) =>
    unionOutlines(stairParts(s.stair)).map((outline) =>
      clipToConvex(
        outline.map((p) => {
          const house = roomPointToHouse(s.room, s.stair.x + p.x, s.stair.y + p.y)
          return roomPointFromHouse(room, house.x, house.y)
        }),
        box
      )
    )
  ).filter((outline) => outline.length >= 3 && polygonArea(outline) > 1e-4)
}

// the area of a polygon, whichever way round it runs
const polygonArea = (points) => Math.abs(points.reduce((sum, p, i) => sum + p.x * points[(i + 1) % points.length].y - points[(i + 1) % points.length].x * p.y, 0)) / 2

// `subject` cut to the inside of a convex polygon `clip` that runs clockwise on the plan (Sutherland-Hodgman)
function clipToConvex(subject, clip) {
  const clockwise = clip.reduce((sum, p, i) => sum + p.x * clip[(i + 1) % clip.length].y - clip[(i + 1) % clip.length].x * p.y, 0) > 0
  let output = subject
  clip.forEach((a, i) => {
    const b = clip[(i + 1) % clip.length]
    const side = (p) => (clockwise ? 1 : -1) * ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x))
    const input = output
    output = []
    input.forEach((current, j) => {
      const previous = input[(j + input.length - 1) % input.length]
      const inside = side(current) >= -1e-9
      const wasInside = side(previous) >= -1e-9
      if (inside !== wasInside) {
        const t = side(previous) / (side(previous) - side(current))
        output.push({ x: previous.x + (current.x - previous.x) * t, y: previous.y + (current.y - previous.y) * t })
      }
      if (inside) output.push(current)
    })
  })
  return output
}

// the openings a room's own stairs make in its ceiling, in metres from its top-left
export function ceilingOutlines(room) {
  const rects = (room.stairs ?? []).flatMap((stair) => stairParts(stair).map((part) => shifted(part, -stair.x, -stair.y)))
  return unionOutlines(rects, floorRects(room))
}

// one stair's outline, in metres from its own top-left corner (an L-shaped stair's is an L)
export const stairOutline = (stair) => unionOutlines(stairParts(stair))[0] ?? []

// ---- drawing: the steps, the way up, and the rails
// the edge of a part at its foot (far = false) or head (far = true), as a segment
function endEdge(part, far) {
  const heading = stairHeading(part.heading)
  const toward = far ? heading : { x: -heading.x, y: -heading.y }
  const edge = (ax, ay, bx, by) => ({ ax, az: ay, bx, bz: by })
  if (toward.y < 0) return edge(part.x0, part.y0, part.x1, part.y0)
  if (toward.y > 0) return edge(part.x0, part.y1, part.x1, part.y1)
  return toward.x > 0 ? edge(part.x1, part.y0, part.x1, part.y1) : edge(part.x0, part.y0, part.x0, part.y1)
}

// the edges that fence a stair, as segments { ax, az, bx, bz } in house coordinates, named by what they are:
// where you step on (foot) and off (head) at its two ends, and the rest (sides)
export function stairEdges(flights) {
  const foot = endEdge(flights[0], false)
  const head = endEdge(flights[flights.length - 1], true)
  const eps = 1e-6
  // what is left of a segment once the stretch of it that lies along `edge` (a horizontal or vertical segment) is taken out
  const without = (seg, edge) => {
    const horizontal = Math.abs(seg.az - seg.bz) < eps
    if (horizontal !== Math.abs(edge.az - edge.bz) < eps) return [seg]
    if (Math.abs(horizontal ? seg.az - edge.az : seg.ax - edge.ax) > eps) return [seg]
    const span = (e) => (horizontal ? [Math.min(e.ax, e.bx), Math.max(e.ax, e.bx)] : [Math.min(e.az, e.bz), Math.max(e.az, e.bz)])
    const [s0, s1] = span(seg)
    const [e0, e1] = span(edge)
    const lo = Math.max(s0, e0)
    const hi = Math.min(s1, e1)
    if (hi - lo <= eps) return [seg]
    const piece = (from, to) => (horizontal ? { ax: from, az: seg.az, bx: to, bz: seg.az } : { ax: seg.ax, az: from, bx: seg.ax, bz: to })
    return [...(lo - s0 > eps ? [piece(s0, lo)] : []), ...(s1 - hi > eps ? [piece(hi, s1)] : [])]
  }
  const outline = unionOutlines(flights)[0] ?? []
  const around = outline.map((p, i) => ({ ax: p.x, az: p.y, bx: outline[(i + 1) % outline.length].x, bz: outline[(i + 1) % outline.length].y }))
  const sides = around.flatMap((seg) => [foot, head].reduce((pieces, edge) => pieces.flatMap((piece) => without(piece, edge)), [seg]))
  return { head, foot, sides: [...sides, ...flightDividers(flights)] }
}

// the line between two flights that run side by side (a U-shaped stair's): they climb to different heights there,
// so it is fenced on both floors even though it is inside the stair's outline
function flightDividers(flights) {
  const eps = 1e-6
  const flightsOnly = flights.filter((part) => part.heading)
  const dividers = []
  flightsOnly.forEach((a, i) =>
    flightsOnly.slice(i + 1).forEach((b) => {
      const y0 = Math.max(a.y0, b.y0)
      const y1 = Math.min(a.y1, b.y1)
      const x0 = Math.max(a.x0, b.x0)
      const x1 = Math.min(a.x1, b.x1)
      if (Math.abs(a.x1 - b.x0) < eps && y1 - y0 > eps) dividers.push({ ax: a.x1, az: y0, bx: a.x1, bz: y1 })
      if (Math.abs(b.x1 - a.x0) < eps && y1 - y0 > eps) dividers.push({ ax: a.x0, az: y0, bx: a.x0, bz: y1 })
      if (Math.abs(a.y1 - b.y0) < eps && x1 - x0 > eps) dividers.push({ ax: x0, az: a.y1, bx: x1, bz: a.y1 })
      if (Math.abs(b.y1 - a.y0) < eps && x1 - x0 > eps) dividers.push({ ax: x0, az: a.y0, bx: x1, bz: a.y0 })
    })
  )
  return dividers
}

// the blocks a stair is built from, in metres from its footprint's top-left: one per step, each from the
// floor up to its top, and a flat block for a landing
export function stairSteps(stair) {
  return stairParts(stair).flatMap((part) => {
    if (!part.heading) return [{ x0: part.x0, y0: part.y0, x1: part.x1, y1: part.y1, top: part.from * STOREY_HEIGHT }]
    const heading = stairHeading(part.heading)
    const alongX = heading.x !== 0
    const tread = (alongX ? part.x1 - part.x0 : part.y1 - part.y0) / part.steps
    const risen = Math.round(part.from * STAIR_STEPS)
    return Array.from({ length: part.steps }, (_, i) => {
      const a = i * tread
      const b = (i + 1) * tread
      const top = (risen + i + 1) * STAIR_RISER
      if (alongX) return heading.x > 0 ? { x0: part.x0 + a, y0: part.y0, x1: part.x0 + b, y1: part.y1, top } : { x0: part.x1 - b, y0: part.y0, x1: part.x1 - a, y1: part.y1, top }
      return heading.y > 0 ? { x0: part.x0, y0: part.y0 + a, x1: part.x1, y1: part.y0 + b, top } : { x0: part.x0, y0: part.y1 - b, x1: part.x1, y1: part.y1 - a, top }
    })
  })
}

// the lines across a stair that mark its steps (and where a landing starts), as [x0, y0, x1, y1] from the footprint's top-left
export function stairTreadLines(stair) {
  return stairParts(stair).flatMap((part) => {
    if (!part.heading) return []
    const heading = stairHeading(part.heading)
    const alongX = heading.x !== 0
    return Array.from({ length: part.steps - 1 }, (_, k) => {
      const t = (k + 1) / part.steps
      if (alongX) {
        const x = heading.x > 0 ? part.x0 + t * (part.x1 - part.x0) : part.x1 - t * (part.x1 - part.x0)
        return [x, part.y0, x, part.y1]
      }
      const y = heading.y > 0 ? part.y0 + t * (part.y1 - part.y0) : part.y1 - t * (part.y1 - part.y0)
      return [part.x0, y, part.x1, y]
    })
  })
}

// the line the arrow on a plan follows, from near the foot up the first flight, through the landing, to near the head
export function stairPath(stair) {
  const parts = stairParts(stair)
  const centre = (part) => ({ x: (part.x0 + part.x1) / 2, y: (part.y0 + part.y1) / 2 })
  const inset = (part, far) => {
    const heading = stairHeading(part.heading)
    const toward = far ? heading : { x: -heading.x, y: -heading.y }
    const half = (heading.x !== 0 ? part.x1 - part.x0 : part.y1 - part.y0) / 2
    const c = centre(part)
    return { x: c.x + toward.x * half * 0.76, y: c.y + toward.y * half * 0.76 }
  }
  // along a flight's own centre line, as far as the middle of the landing: where the way up bends
  const bend = (flight, landing) => {
    const c = centre(flight)
    const l = centre(landing)
    return stairHeading(flight.heading).x !== 0 ? { x: l.x, y: c.y } : { x: c.x, y: l.y }
  }
  const landing = parts.find((part) => !part.heading)
  const bends = landing ? [bend(parts[0], landing), bend(parts[parts.length - 1], landing)] : []
  const apart = (p, i) => i === 0 || Math.hypot(p.x - bends[i - 1].x, p.y - bends[i - 1].y) > 1e-6 // (an L's two bends are one point)
  return [inset(parts[0], false), ...bends.filter(apart), inset(parts[parts.length - 1], true)]
}

// The rails along a stair's open sides, as straight bars { ax, ay, az, bx, by, bz } in metres from the
// footprint's top-left (y is up): they follow a flight's slope and run level over a landing. Sides where one
// part meets another, and the ends of the flights, get none.
export function stairRails(stair, height = 0.9, inset = 0.03) {
  const parts = stairParts(stair)
  const rails = []
  parts.forEach((part) => {
    const heading = part.heading ? stairHeading(part.heading) : null
    const sides = [
      { ax: part.x0, ay: part.y0, bx: part.x1, by: part.y0, nx: 0, ny: -1 },
      { ax: part.x0, ay: part.y1, bx: part.x1, by: part.y1, nx: 0, ny: 1 },
      { ax: part.x0, ay: part.y0, bx: part.x0, by: part.y1, nx: -1, ny: 0 },
      { ax: part.x1, ay: part.y0, bx: part.x1, by: part.y1, nx: 1, ny: 0 },
    ]
    sides.forEach((side) => {
      if (heading && side.nx * heading.x + side.ny * heading.y !== 0) return // a flight's foot and head have no rail
      const mx = (side.ax + side.bx) / 2 + side.nx * 0.02
      const my = (side.ay + side.by) / 2 + side.ny * 0.02
      // meets the landing (or is the landing's side onto a flight): no rail. Two flights side by side keep theirs
      if (parts.some((other) => other !== part && insideRect(other, mx, my) && (!part.heading || !other.heading))) return
      const rise = (x, y) => (part.heading ? (part.from + partProgress(part, x, y) * (part.to - part.from)) * STOREY_HEIGHT : part.from * STOREY_HEIGHT) + height
      rails.push({
        ax: side.ax - side.nx * inset,
        ay: rise(side.ax, side.ay),
        az: side.ay - side.ny * inset,
        bx: side.bx - side.nx * inset,
        by: rise(side.bx, side.by),
        bz: side.by - side.ny * inset,
      })
    })
  })
  return rails
}
