// Stairs: a flight in a room that climbs to the floor above: { id, x, y, width, length, direction, turn?, finish?, rail?, risers? } (the last three
// are how it looks: see stairStyle.js). `x`/`y` are the footprint's
// top-left corner in metres from the room's own top-left, `width` is across the flight, `length` along it, and `direction`
// ('n' | 'e' | 's' | 'w') is the way it RISES. A straight stair's footprint is width x length for n/s and length x width for e/w.
// With `turn` the stair has two flights and a landing, half the storey's risers in each:
//   'left' | 'right' — L-shaped: a first flight of `length` going `direction`, a square landing (width x width) at its head, then a
//     second flight of `length` off to the side it turns to. The footprint is a (length + width) square, L-shaped inside it.
//   'u-left' | 'u-right' — U-shaped: the second flight comes back alongside the first, on that side, the landing joining the two
//     (2 x width wide). The footprint is 2 x width across and length + width along.
//   'spiral-right' | 'spiral-left' — spiral: one turn round a central column, clockwise or anticlockwise on the plan, `width` across
//     each step (`length` is not used). The footprint is a square just holding the circle. `direction` is the way you are heading
//     as you step on, at the foot.
//   'winder-left' | 'winder-right' — like the L, but the steps fan round the corner instead of a flat landing: three wedge-shaped winder
//     steps, each turning 30 degrees about the inner corner, in the corner square. A first flight of 7 steps, the 3 winders, then a second
//     flight of 8 (18 risers in all, each the same height). The footprint is the L's: a (length + width) square.
//   'half-winder-left' | 'half-winder-right' — like the U, but six winder steps (30 degrees each) fan round the half turn in place of the
//     landing, about the middle of its inner edge: 6 steps, the 6 winders, 6 steps. The footprint is the U's.
// Everything is described as PARTS — flights and landings, each a rectangle with a heading and the height it starts and ends at (a spiral
// is one curved part, and a fan of winders is a rectangle with a `kind` of its own) — so the drawing, the openings and the walkthrough
// all work from the same shape.
// A stair belongs to a room — measured from the room's corner, moving with it — but is not held inside it: it can stand against the
// house outside, or in the next room along. Its sizes have limits of their own. Framework-free, for testing.
import { STOREY_HEIGHT, levelOf, sameLevel } from '../constants/levels'
import { roomPointFromHouse, roomPointToHouse } from './sharedWalls'
import { cleanStairStyle, stairRail, stairRisers } from './stairStyle'

export const STAIR_STEPS = 18 // risers per flight: about 18 cm each over a 3.2 m storey
export const STAIR_RISER = STOREY_HEIGHT / STAIR_STEPS
export const MIN_STAIR_WIDTH = 0.6
export const MAX_STAIR_WIDTH = 3
export const MIN_STAIR_LENGTH = 1.5
export const MAX_STAIR_LENGTH = 10
export const STAIR_DIRECTIONS = ['n', 'e', 's', 'w']
export const MAX_TURNED_LENGTH = 5 // each flight of an L-shaped stair
export const STAIR_TURNS = ['left', 'right', 'u-left', 'u-right', 'spiral-right', 'spiral-left', 'winder-left', 'winder-right', 'half-winder-left', 'half-winder-right']
export const SPIRAL_CORE = 0.15 // metres: the radius of the column a spiral stair winds round
export const WINDER_ANGLE = Math.PI / 6 // how far each winder step turns round the corner: 30 degrees
export const WINDER_POST = 0.05 // metres: the radius of the post at the inner corner of a fan of winders
const STAIR_RAIL_HEIGHT = 0.9 // metres: how far above the steps a railing runs
export const DEFAULT_STAIR = { width: 1, length: 4.5, direction: 'n' }
export const STAIR_REACH = 30 // metres: how far past its room's edges a stair may be put (a limit against nonsense, not a rule of the plan)
export const STAIR_SNAP = 0.2 // metres: how near a wall a dragged stair has to come to settle flush against it

export const stairTurn = (stair) => (STAIR_TURNS.includes(stair.turn) ? stair.turn : null)
const isWinder = (turn) => turn === 'winder-left' || turn === 'winder-right' // the L with a fan of winders at the corner
const isHalfWinder = (turn) => turn === 'half-winder-left' || turn === 'half-winder-right' // the U with a fan of winders round the half turn
const hasFan = (turn) => isWinder(turn) || isHalfWinder(turn)
const isU = (turn) => turn === 'u-left' || turn === 'u-right' || isHalfWinder(turn) // (the shape of the footprint)
export const isSpiral = (turn) => turn === 'spiral-left' || turn === 'spiral-right'
const turnsRight = (turn) => turn === 'right' || turn === 'u-right' || turn === 'winder-right' || turn === 'half-winder-right'

// the way each direction points on the plan (y grows downward)
const HEADING = { n: { x: 0, y: -1 }, e: { x: 1, y: 0 }, s: { x: 0, y: 1 }, w: { x: -1, y: 0 } }
export const stairHeading = (direction) => HEADING[direction] ?? HEADING.n

// footprint size on the plan
export function stairSize(stair) {
  const turn = stairTurn(stair)
  if (isSpiral(turn)) {
    const across = 2 * (SPIRAL_CORE + stair.width)
    return { w: across, h: across }
  }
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

// where a spiral stair's first step starts, as an angle on the plan (y grows downward, so angles run clockwise): the
// step you step on faces the way you are heading, so heading north you step on from the south
const SPIRAL_ENTRY = { n: Math.PI / 2, e: Math.PI, s: -Math.PI / 2, w: 0 }
const SPIRAL_STEP = (2 * Math.PI) / STAIR_STEPS

// A spiral stair is one curved part: a ring from the column out to the edge, one full turn climbing the whole storey. It
// is drawn and fenced as a ring of STAIR_STEPS straight edges, one for each step's outer edge.
function spiralPart(stair, turn) {
  const outer = SPIRAL_CORE + stair.width
  const dir = turn === 'spiral-right' ? 1 : -1
  const entry = SPIRAL_ENTRY[STAIR_DIRECTIONS.includes(stair.direction) ? stair.direction : 'n']
  return { kind: 'spiral', x0: 0, y0: 0, x1: 2 * outer, y1: 2 * outer, cx: outer, cy: outer, r0: SPIRAL_CORE, r1: outer, dir, start: entry - (dir * SPIRAL_STEP) / 2, heading: 'spiral', from: 0, to: 1, steps: STAIR_STEPS }
}

// a point on a spiral at radius `r` and `step` steps round from where it starts (a fraction is part way along a step)
const onSpiral = (part, r, step) => {
  const angle = part.start + part.dir * step * SPIRAL_STEP
  return { x: part.cx + r * Math.cos(angle), y: part.cy + r * Math.sin(angle) }
}

// ---- a fan of winders: wedge steps round a corner
// A fan is a rectangle with a pivot on its edge (the inner corner of an L, the middle of a U's inner edge) and `steps` wedges of WINDER_ANGLE
// each fanning from it, starting at the angle `start` and going on the way `dir` says (+1 clockwise on the plan, -1 anticlockwise: y is down).
// `open` lists the sides of the rectangle that are open to the air and want a rail, each as the direction it faces: [[1, 0], [0, -1]].
const EPS = 1e-9
const tidy = (value) => Math.round(value * 1e9) / 1e9
const turnedBy = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle)) // (an angle from -pi to pi)

// where a ray from the pivot at `angle` leaves the rectangle
function fanHit(part, angle) {
  const dx = Math.cos(angle)
  const dy = Math.sin(angle)
  const reach = Math.min(
    dx > EPS ? (part.x1 - part.pivotX) / dx : Infinity,
    dx < -EPS ? (part.x0 - part.pivotX) / dx : Infinity,
    dy > EPS ? (part.y1 - part.pivotY) / dy : Infinity,
    dy < -EPS ? (part.y0 - part.pivotY) / dy : Infinity
  )
  return { x: tidy(part.pivotX + reach * dx), y: tidy(part.pivotY + reach * dy) }
}

// how far round the fan a point is from the pivot, in radians from the fan's first edge, taken the way round that puts every angle the fan
// covers between 0 and its whole sweep
function fanTurned(part, px, py) {
  const sweep = part.steps * WINDER_ANGLE
  const turned = part.dir * (Math.atan2(py - part.pivotY, px - part.pivotX) - part.start)
  const wrapped = ((((turned - sweep / 2 + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI
  return wrapped + sweep / 2
}

// how far up the fan a point is: 0 at its first edge, 1 at its last
const fanProgress = (part, px, py) => Math.max(0, Math.min(1, fanTurned(part, px, py) / (part.steps * WINDER_ANGLE)))

// where the ray between winder `k - 1` and winder `k` leaves the rectangle
const fanEdge = (part, k) => fanHit(part, part.start + part.dir * k * WINDER_ANGLE)

// the outline of each wedge, convex, from the pivot out to the first ray, round any corner of the rectangle it takes in, and back along the last ray
function fanWedges(part) {
  const corners = [[part.x0, part.y0], [part.x1, part.y0], [part.x1, part.y1], [part.x0, part.y1]]
    .filter(([x, y]) => Math.hypot(x - part.pivotX, y - part.pivotY) > EPS)
    .map(([x, y]) => ({ x, y, turned: fanTurned(part, x, y) / WINDER_ANGLE }))
  return Array.from({ length: part.steps }, (_, i) => {
    const between = corners.filter((c) => c.turned > i + 1e-6 && c.turned < i + 1 - 1e-6).sort((a, b) => a.turned - b.turned)
    return [{ x: part.pivotX, y: part.pivotY }, fanEdge(part, i), ...between.map(({ x, y }) => ({ x, y })), fanEdge(part, i + 1)]
  })
}

// the L or U drawn going north and turning left, but with winders at the turn. The flights have as nearly as can be the same number of
// steps: 7 + 3 winders + 8 for the L, 6 + 6 winders + 6 for the U.
function fannedParts(width, along, halfTurn) {
  const turning = halfTurn ? 6 : 3
  const first = Math.floor((STAIR_STEPS - turning) / 2)
  const second = STAIR_STEPS - turning - first
  const at = (risers) => risers / STAIR_STEPS
  const fan = (box, pivot, open) => ({ kind: 'winder', ...box, heading: null, pivotX: pivot, pivotY: width, start: 0, dir: -1, open, from: at(first), to: at(first + turning), steps: turning })
  if (halfTurn) {
    return [
      { x0: width, y0: width, x1: 2 * width, y1: along, heading: 'n', from: 0, to: at(first), steps: first },
      fan({ x0: 0, y0: 0, x1: 2 * width, y1: width }, width, [[1, 0], [0, -1], [-1, 0]]),
      { x0: 0, y0: width, x1: width, y1: along, heading: 's', from: at(first + turning), to: 1, steps: second },
    ]
  }
  return [
    { x0: along - width, y0: width, x1: along, y1: along, heading: 'n', from: 0, to: at(first), steps: first },
    fan({ x0: along - width, y0: 0, x1: along, y1: width }, along - width, [[1, 0], [0, -1]]),
    { x0: 0, y0: 0, x1: along - width, y1: width, heading: 'w', from: at(first + turning), to: 1, steps: second },
  ]
}

// in metres from the footprint's own top-left
export function stairParts(stair) {
  const { width, length, direction } = stair
  const turn = stairTurn(stair)
  if (!turn) {
    const { w, h } = stairSize(stair)
    return [{ x0: 0, y0: 0, x1: w, y1: h, heading: direction, from: 0, to: 1, steps: STAIR_STEPS }]
  }
  if (isSpiral(turn)) return [spiralPart(stair, turn)]
  const half = STAIR_STEPS / 2
  // drawn going north and turning left (west); mirrored and turned from there. `box` is the footprint it is drawn in
  const along = length + width
  const u = isU(turn)
  const box = u ? { w: 2 * width, h: along } : { w: along, h: along }
  const northLeft = hasFan(turn)
    ? fannedParts(width, along, u)
    : u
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
  // (a fan's pivot, where it starts, the way it turns and its open sides go with it: a mirror reverses the turn, a quarter turn does not)
  const mirrored = (part, w) => ({
    ...part,
    x0: w - part.x1,
    x1: w - part.x0,
    heading: part.heading && MIRROR[part.heading],
    ...(part.kind === 'winder' ? { pivotX: w - part.pivotX, start: Math.PI - part.start, dir: -part.dir, open: part.open.map(([nx, ny]) => [0 - nx, ny]) } : {}),
  })
  const quarterTurned = (part, h) => ({
    ...part,
    x0: h - part.y1,
    y0: part.x0,
    x1: h - part.y0,
    y1: part.x1,
    heading: part.heading && QUARTER_TURN[part.heading],
    ...(part.kind === 'winder' ? { pivotX: h - part.pivotY, pivotY: part.pivotX, start: part.start + Math.PI / 2, open: part.open.map(([nx, ny]) => [0 - ny, nx]) } : {}),
  })
  return northLeft.map((part) => {
    let placed = turnsRight(turn) ? mirrored(part, box.w) : part
    let { h } = box
    let { w } = box
    for (let quarter = 0; quarter < QUARTERS[direction]; quarter++) {
      placed = quarterTurned(placed, h)
      ;[w, h] = [h, w]
    }
    return placed.kind === 'winder' ? { ...placed, start: turnedBy(placed.start) } : placed
  })
}

// the parts in house coordinates
export function stairFlights(room, stair) {
  const dx = room.x + stair.x
  const dy = room.y + stair.y
  return stairParts(stair).map((part) => ({
    ...part,
    x0: part.x0 + dx,
    y0: part.y0 + dy,
    x1: part.x1 + dx,
    y1: part.y1 + dy,
    ...(part.kind === 'spiral' ? { cx: part.cx + dx, cy: part.cy + dy } : {}),
    ...(part.kind === 'winder' ? { pivotX: part.pivotX + dx, pivotY: part.pivotY + dy } : {}),
  }))
}

export const insideRect = (rect, px, py) => px >= rect.x0 && px <= rect.x1 && py >= rect.y0 && py <= rect.y1

// is a point on a part: in its rectangle (a fan of winders fills its), or for a spiral in the ring between its column and its edge
export function insidePart(part, px, py) {
  if (part.kind !== 'spiral') return insideRect(part, px, py)
  const distance = Math.hypot(px - part.cx, py - part.cy)
  return distance >= part.r0 && distance <= part.r1
}

// how far along a flight a point is: 0 at its foot, 1 at its head, clamped (for a fan of winders, how far round it is, by its angle)
export function partProgress(part, px, py) {
  if (part.kind === 'spiral') {
    // how far round the turn the point is, from where the first step starts, in the way it climbs
    const turned = (part.dir * (Math.atan2(py - part.cy, px - part.cx) - part.start)) % (2 * Math.PI)
    return (turned < 0 ? turned + 2 * Math.PI : turned) / (2 * Math.PI)
  }
  if (part.kind === 'winder') return fanProgress(part, px, py) // (how far round the fan: each winder is a share of the angle)
  const heading = stairHeading(part.heading)
  const length = heading.x !== 0 ? part.x1 - part.x0 : part.y1 - part.y0
  const along = heading.x !== 0 ? (heading.x > 0 ? px - part.x0 : part.x1 - px) : heading.y > 0 ? py - part.y0 : part.y1 - py
  return Math.max(0, Math.min(1, along / length))
}

// how high above the floor the stair's surface is at (px, py), or null off the stair: a smooth ramp up a
// flight, flat on a landing — for walking
export function heightOnFlights(flights, px, py) {
  const part = flights.find((flight) => insidePart(flight, px, py))
  if (!part) return null
  const climbed = part.heading || part.kind ? partProgress(part, px, py) * (part.to - part.from) : 0
  return (part.from + climbed) * STOREY_HEIGHT
}

const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

// a stair brought back within its limits: sizes kept in range and an unknown direction or turn dropped. It may stand
// anywhere — inside its room, outside the house or in the next room — as far as STAIR_REACH from the room's edges
export function clampStair(room, stair) {
  const turn = stairTurn(stair)
  const direction = STAIR_DIRECTIONS.includes(stair.direction) ? stair.direction : DEFAULT_STAIR.direction
  const width = clamp(stair.width, MIN_STAIR_WIDTH, MAX_STAIR_WIDTH)
  const length = clamp(stair.length, MIN_STAIR_LENGTH, turn ? MAX_TURNED_LENGTH : MAX_STAIR_LENGTH)
  const { w, h } = stairSize({ width, length, direction, turn })
  const clamped = {
    ...stair,
    width,
    length,
    direction,
    x: clamp(stair.x, -w - STAIR_REACH, room.width + STAIR_REACH),
    y: clamp(stair.y, -h - STAIR_REACH, room.height + STAIR_REACH),
  }
  if (turn) clamped.turn = turn
  else delete clamped.turn
  return cleanStairStyle(clamped) // (its finish, railing and steps: see stairStyle.js; each is only there when it is not the usual)
}

// the walls a dragged stair settles against, as boxes { x0, y0, x1, y1 } in its room's own frame: its own room's, and those of
// the other rooms on the same floor — so a stair can be put flat against the house wherever the wall is, whichever room the
// stair belongs to. (A turned room's frame is not the house's, so a stair in one settles against its own room's walls only.)
export function snapBoxes(room, rooms = []) {
  const own = { x0: 0, y0: 0, x1: room.width, y1: room.height }
  if (room.rotation) return [own]
  const others = rooms.filter((other) => other.id !== room.id && !other.rotation && sameLevel(other, room))
  return [own, ...others.map((other) => ({ x0: other.x - room.x, y0: other.y - room.y, x1: other.x + other.width - room.x, y1: other.y + other.height - room.y }))]
}

// where a stair dragged to (x, y) settles: to 5 cm, or — within `threshold` of a wall (one of `boxes`, its own room's by
// default) — flush against it, inside the room or outside it, so a stair put against the house sits right up to the wall
export function placeStair(room, stair, x, y, { boxes = snapBoxes(room), threshold = STAIR_SNAP } = {}) {
  const { w, h } = stairSize(stair)
  const settle = (value, size, edges) => {
    let best = null
    for (const [lo, hi] of edges) {
      for (const target of [lo, hi - size, lo - size, hi]) {
        if (Math.abs(value - target) <= threshold && (best === null || Math.abs(value - target) < Math.abs(value - best))) best = target
      }
    }
    return best ?? Math.round(value * 20) / 20
  }
  return { x: settle(x, w, boxes.map((b) => [b.x0, b.x1])), y: settle(y, h, boxes.map((b) => [b.y0, b.y1])) }
}

// does any of the room's stairs stand even partly outside the room?
export const stairsReachOutside = (room) =>
  (room.stairs ?? []).some((stair) => {
    const { w, h } = stairSize(stair)
    return stair.x < 0 || stair.y < 0 || stair.x + w > room.width || stair.y + h > room.height
  })

// what changes when a stair is made straight or turned (`turn` is one of STAIR_TURNS or null): a turned stair's
// flights are each about half the straight run, and the other way round
export function reshapeStair(stair, turn) {
  if (turn === stairTurn(stair)) return {}
  const wasSpiral = isSpiral(stairTurn(stair))
  if (!turn) return { turn: null, length: clamp(wasSpiral ? DEFAULT_STAIR.length : stair.length * 2, MIN_STAIR_LENGTH, MAX_STAIR_LENGTH) }
  if (isSpiral(turn)) return { turn } // (a spiral has no flights, so its length is left as it was)
  return { turn, length: clamp(stairTurn(stair) && !wasSpiral ? stair.length : stair.length / 2, MIN_STAIR_LENGTH, MAX_TURNED_LENGTH) }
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

// the outline of a spiral stair as a ring of straight edges, one for each step's outer edge: points in the stair's frame
const spiralOutline = (part) => Array.from({ length: part.steps }, (_, i) => onSpiral(part, part.r1, i))
const spiralCore = (part) => Array.from({ length: part.steps }, (_, i) => onSpiral(part, part.r0, i))

// The outline(s) of what some parts cover, cut to `within` (rectangles) when given: rectangles are joined
// into one outline (see unionOutlines), a spiral is its ring of edges, cut to the box round `within`
function partsOutlines(parts, within = null) {
  const spiral = parts.find((part) => part.kind === 'spiral')
  if (!spiral) return unionOutlines(parts, within)
  const outline = spiralOutline(spiral)
  if (!within) return [outline]
  const box = [
    { x: Math.min(...within.map((r) => r.x0)), y: Math.min(...within.map((r) => r.y0)) },
    { x: Math.max(...within.map((r) => r.x1)), y: Math.min(...within.map((r) => r.y0)) },
    { x: Math.max(...within.map((r) => r.x1)), y: Math.max(...within.map((r) => r.y1)) },
    { x: Math.min(...within.map((r) => r.x0)), y: Math.max(...within.map((r) => r.y1)) },
  ]
  const clipped = clipToConvex(outline, box)
  return clipped.length >= 3 ? [clipped] : []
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
  if (!room.rotation && below.every((s) => !s.room.rotation && !isSpiral(stairTurn(s.stair)))) {
    const rects = below.flatMap((s) => s.flights).map((part) => shifted(part, room.x, room.y))
    return unionOutlines(rects, floorRects(room))
  }
  // a turned room is involved: each stair's outline is carried from the room it is in, through the house, into this
  // room's frame, and cut to this room's outline (as a rectangle: a notch in an L-shaped room is not taken out)
  const box = [{ x: 0, y: 0 }, { x: room.width, y: 0 }, { x: room.width, y: room.height }, { x: 0, y: room.height }]
  return below.flatMap((s) =>
    partsOutlines(stairParts(s.stair)).map((outline) =>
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
  return (room.stairs ?? []).flatMap((stair) => {
    const parts = stairParts(stair)
    if (parts[0].kind === 'spiral') {
      const outline = partsOutlines(parts, floorRects(room).map((r) => shifted(r, stair.x, stair.y))) // the room's floor, in the stair's frame
      return outline.map((polygon) => polygon.map((p) => ({ x: p.x + stair.x, y: p.y + stair.y })))
    }
    return unionOutlines(parts.map((part) => shifted(part, -stair.x, -stair.y)), floorRects(room))
  })
}

// one stair's outline, in metres from its own top-left corner (an L-shaped stair's is an L)
export const stairOutline = (stair) => partsOutlines(stairParts(stair))[0] ?? []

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
  if (flights[0].kind === 'spiral') return spiralEdges(flights[0])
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

// how many steps' outer edges are left open at each end of a spiral to step on and off by: enough for a person to fit through
// (a single step's edge can be narrower than they are on a small stair)
const OPENING_WIDTH = 0.65
export const spiralOpening = (part) => Math.max(1, Math.min(4, Math.ceil(OPENING_WIDTH / (2 * part.r1 * Math.sin(SPIRAL_STEP / 2)))))

// A spiral's edges: you step on across the outer edges of the first few steps (foot, a list of edges) and off across the
// last few (head); the rest of its outer edge is fenced, so is the column in the middle, and so is the line where the last
// step meets the first (they are a whole storey apart there)
function spiralEdges(part) {
  const segment = (a, b) => ({ ax: a.x, az: a.y, bx: b.x, bz: b.y })
  const ring = (points) => points.map((p, i) => segment(p, points[(i + 1) % points.length]))
  const outer = ring(spiralOutline(part)) // one edge for each step
  const seam = segment(onSpiral(part, part.r0, 0), onSpiral(part, part.r1, 0))
  const open = spiralOpening(part)
  return { foot: outer.slice(0, open), head: outer.slice(-open), sides: [...outer.slice(open, -open), ...ring(spiralCore(part)), seam] }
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
    if (part.kind === 'spiral') {
      // each step is a wedge, as an outline on the plan (`poly`) and the rectangle round it
      return Array.from({ length: part.steps }, (_, i) => {
        const poly = [onSpiral(part, part.r0, i), onSpiral(part, part.r1, i), onSpiral(part, part.r1, i + 1), onSpiral(part, part.r0, i + 1)]
        const xs = poly.map((p) => p.x)
        const ys = poly.map((p) => p.y)
        return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys), poly, top: (i + 1) * STAIR_RISER }
      })
    }
    if (part.kind === 'winder') {
      // each winder is a wedge round the pivot, a riser higher than the one before it (the spiral's way: an outline on the plan and the rectangle round it)
      const risen = Math.round(part.from * STAIR_STEPS)
      return fanWedges(part).map((poly, i) => {
        const xs = poly.map((p) => p.x)
        const ys = poly.map((p) => p.y)
        return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys), poly, top: (risen + i + 1) * STAIR_RISER }
      })
    }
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

// the post a spiral stair winds round, from the floor to the floor above, in metres from the footprint's top-left; or the post at the inner
// corner of a fan of winders (standing in the corner just clear of both edges, up to the top of the railing there, or to the top of the
// highest winder when the stair has no railing; with solid steps and no railing there is none to show); null for the rest
export function stairColumn(stair) {
  const parts = stairParts(stair)
  const [part] = parts
  if (part.kind === 'spiral') return { x: part.cx, y: part.cy, radius: part.r0, height: STOREY_HEIGHT }
  const fan = parts.find((p) => p.kind === 'winder')
  if (!fan) return null
  const railed = stairRail(stair) !== 'none'
  if (!railed && stairRisers(stair) !== 'open') return null
  const sweep = fan.steps * WINDER_ANGLE
  const middle = fan.start + (fan.dir * sweep) / 2
  const away = WINDER_POST / Math.sin(sweep / 2) // (far enough from the pivot for the post to be tangent to the two edges that meet there)
  return { x: fan.pivotX + away * Math.cos(middle), y: fan.pivotY + away * Math.sin(middle), radius: WINDER_POST, height: fan.to * STOREY_HEIGHT + (railed ? STAIR_RAIL_HEIGHT : 0) }
}

// the lines across a stair that mark its steps (and where a landing starts; a fan's run out from its pivot), as [x0, y0, x1, y1] from the footprint's top-left
export function stairTreadLines(stair) {
  return stairParts(stair).flatMap((part) => {
    if (part.kind === 'spiral') {
      return Array.from({ length: part.steps - 1 }, (_, k) => {
        const a = onSpiral(part, part.r0, k + 1)
        const b = onSpiral(part, part.r1, k + 1)
        return [a.x, a.y, b.x, b.y]
      })
    }
    if (part.kind === 'winder') {
      // a line from the pivot to where each ray between two winders meets the edge
      return Array.from({ length: part.steps - 1 }, (_, k) => {
        const end = fanEdge(part, k + 1)
        return [part.pivotX, part.pivotY, end.x, end.y]
      })
    }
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

// the line the arrow on a plan follows, from near the foot up the first flight, through the landing (or round the fan of winders), to near the head
export function stairPath(stair) {
  const parts = stairParts(stair)
  if (parts[0].kind === 'spiral') {
    // round the turn at the middle of the steps, from just after it starts to just before it ends
    const part = parts[0]
    const middle = (part.r0 + part.r1) / 2
    return Array.from({ length: 21 }, (_, i) => onSpiral(part, middle, part.steps * (0.06 + (0.88 * i) / 20)))
  }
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
  const fan = parts.find((part) => part.kind === 'winder')
  if (fan) {
    // up the first flight, round the fan along the middle of the steps (half a stair's width from the pivot, where the middle of both flights meets it), and on up the second
    const middle = Math.min(fan.x1 - fan.x0, fan.y1 - fan.y0) / 2
    const round = fan.steps * 4
    const arc = Array.from({ length: round + 1 }, (_, i) => {
      const angle = fan.start + (fan.dir * i * fan.steps * WINDER_ANGLE) / round
      return { x: fan.pivotX + middle * Math.cos(angle), y: fan.pivotY + middle * Math.sin(angle) }
    })
    return [inset(parts[0], false), ...arc, inset(parts[parts.length - 1], true)]
  }
  const landing = parts.find((part) => !part.heading)
  const bends = landing ? [bend(parts[0], landing), bend(parts[parts.length - 1], landing)] : []
  const apart = (p, i) => i === 0 || Math.hypot(p.x - bends[i - 1].x, p.y - bends[i - 1].y) > 1e-6 // (an L's two bends are one point)
  return [inset(parts[0], false), ...bends.filter(apart), inset(parts[parts.length - 1], true)]
}

// the rails round the open sides of a fan of winders: the edge of each wedge, a straight bar from one ray to the next (and to any corner between) at the
// height of the steps there, so the rail climbs round with the fan and meets the flights' rails at either end
function fanRails(part, height, inset) {
  const rise = (p) => (part.from + fanProgress(part, p.x, p.y) * (part.to - part.from)) * STOREY_HEIGHT + height
  // (the rail stands a little inside the edge, as the flights' do)
  const inside = (p) =>
    part.open.reduce((at, [nx, ny]) => {
      const onSide = nx === 0 ? Math.abs(p.y - (ny > 0 ? part.y1 : part.y0)) < 1e-6 : Math.abs(p.x - (nx > 0 ? part.x1 : part.x0)) < 1e-6
      return onSide ? { x: at.x - nx * inset, y: at.y - ny * inset } : at
    }, p)
  return fanWedges(part).flatMap((wedge) => {
    const edge = wedge.slice(1) // (all but the pivot)
    return edge.slice(0, -1).map((a, i) => {
      const [from, to] = [inside(a), inside(edge[i + 1])]
      return { ax: from.x, ay: rise(a), az: from.y, bx: to.x, by: rise(edge[i + 1]), bz: to.y }
    })
  })
}

// The rails along a stair's open sides, as straight bars { ax, ay, az, bx, by, bz } in metres from the
// footprint's top-left (y is up): they follow a flight's slope and run level over a landing. Sides where one
// part meets another, and the ends of the flights, get none.
export function stairRails(stair, height = STAIR_RAIL_HEIGHT, inset = 0.03) {
  const parts = stairParts(stair)
  if (parts[0].kind === 'spiral') {
    // along the outer edge, a bar for each step but the ones you step on and off by
    const part = parts[0]
    const open = spiralOpening(part)
    return Array.from({ length: part.steps - 2 * open }, (_, k) => {
      const i = k + open
      const a = onSpiral(part, part.r1 - inset, i)
      const b = onSpiral(part, part.r1 - inset, i + 1)
      return { ax: a.x, ay: (i / part.steps) * STOREY_HEIGHT + height, az: a.y, bx: b.x, by: ((i + 1) / part.steps) * STOREY_HEIGHT + height, bz: b.y }
    })
  }
  const rails = []
  parts.forEach((part) => {
    if (part.kind === 'winder') {
      rails.push(...fanRails(part, height, inset)) // (round a fan's outer edge: the flights' inner rails meet at its post)
      return
    }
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
      if (parts.some((other) => other !== part && insidePart(other, mx, my) && (!part.heading || !other.heading))) return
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
