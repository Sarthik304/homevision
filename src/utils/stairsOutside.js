// A stair that stands OUTSIDE the house, flush against one of a room's outer walls: where it goes, and why it cannot go somewhere.
// It is an ordinary stair of its room (so it moves, copies, flips and saves like any other) put just beyond the wall, climbing TOWARD
// the house so that it arrives at the wall, where a door on the floor above would be. Sides are named as the plan shows them
// ('top' is the top of the plan, in the room's own frame: a turned room's stair turns with it). Framework-free, for testing.
import { getLEdges } from '../constants/lshape'
import { quadCornersOf } from '../constants/quad'
import { sameLevel } from '../constants/levels'
import { roomPointToHouse } from './sharedWalls'
import { DEFAULT_STAIR, MIN_STAIR_WIDTH, stairSize } from './stairs'

export const OUTSIDE_SIDES = ['top', 'right', 'bottom', 'left']
export const SIDE_LABEL = { top: 'Top of the plan', right: 'Right of the plan', bottom: 'Bottom of the plan', left: 'Left of the plan' }
// ... and in a sentence
export const SIDE_WORDS = { top: 'top side', right: 'right-hand side', bottom: 'bottom side', left: 'left-hand side' }
// the way a stair climbs when it stands on each side: toward the house
export const TOWARD_HOUSE = { top: 's', right: 'w', bottom: 'n', left: 'e' }
// what an outside stair is made of to start with: stone and steel stand the weather better than a living room's wood
export const OUTSIDE_LOOK = { finish: 'concrete' }

const EPS = 1e-6

// does the stair stand wholly outside its room's box, beside it or beyond it? (one only partly outside, or inside, does not)
export function standsOutside(room, stair) {
  const { w, h } = stairSize(stair)
  return stair.x >= room.width - EPS || stair.y >= room.height - EPS || stair.x + w <= EPS || stair.y + h <= EPS
}

const STEP = 0.05 // metres: how far apart the places tried along a wall are

const tidy = (value) => Math.round(value * 1e9) / 1e9

// The stretch of a room's wall on `side` that a stair can stand flush against, in the room's own frame: where the wall is
// (`coord`: its y for the top and bottom, its x for the left and right) and how far along it runs (`lo` to `hi`). null for a wall that is
// slanted (a four-sided room's can be).
function outerWall(room, side) {
  const { width, height } = room
  if (room.shape === 'L') {
    const notchWidth = Math.min(room.notchWidth ?? 0, width)
    const notchHeight = Math.min(room.notchHeight ?? 0, height)
    // (the L is a rectangle with its top-right corner cut away: the top wall stops short, and the right wall starts lower)
    const edges = getLEdges(width, height, notchWidth, notchHeight)
    const edge = edges.find((e) => e.key === side)
    return edge ? wallOfEdge(edge, side) : null
  }
  if (room.shape === 'quad') {
    const corners = quadCornersOf(room)
    const edge = { top: { from: corners.tl, to: corners.tr }, right: { from: corners.tr, to: corners.br }, bottom: { from: corners.br, to: corners.bl }, left: { from: corners.bl, to: corners.tl } }[side]
    return wallOfEdge(edge, side)
  }
  const whole = { top: { coord: 0, lo: 0, hi: width }, bottom: { coord: height, lo: 0, hi: width }, left: { coord: 0, lo: 0, hi: height }, right: { coord: width, lo: 0, hi: height } }
  return whole[side]
}

function wallOfEdge({ from, to }, side) {
  const level = side === 'top' || side === 'bottom'
  const crossing = level ? [from.y, to.y] : [from.x, to.x] // the coordinate that has to stay the same along a straight wall
  if (Math.abs(crossing[0] - crossing[1]) > EPS) return null
  const along = level ? [from.x, to.x] : [from.y, to.y]
  return { coord: crossing[0], lo: Math.min(...along), hi: Math.max(...along) }
}

// the box a rectangle of the room's own frame covers in the house (a turned room's is the box round its turned corners)
function houseBox(room, x0, y0, x1, y1) {
  const corners = [roomPointToHouse(room, x0, y0), roomPointToHouse(room, x1, y0), roomPointToHouse(room, x1, y1), roomPointToHouse(room, x0, y1)]
  const xs = corners.map((c) => c.x)
  const ys = corners.map((c) => c.y)
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }
}

const roomBox = (room) => houseBox(room, 0, 0, room.width, room.height)
const overlaps = (a, b) => a.x0 < b.x1 - EPS && b.x0 < a.x1 - EPS && a.y0 < b.y1 - EPS && b.y0 < a.y1 - EPS

// A new stair standing outside `room`, flush against its wall on `side`, centred along it; or { ok: false, why } in plain words when there
// is nowhere to put it. The centre may be taken by another room of the same floor: it then slides along the wall to the nearest
// free place. `rooms` is every room of the plan (the room itself may be among them).
export function newOutsideStair(room, rooms, side, id) {
  if (!OUTSIDE_SIDES.includes(side)) return { ok: false, why: 'Pick a side of the room for the stairs.' }
  const sideWords = SIDE_WORDS[side]
  const wall = outerWall(room, side)
  if (!wall) return { ok: false, why: `The ${sideWords} wall of this room is slanted, so stairs cannot stand flat against it. Add stairs in the room and drag them to where you want them.` }

  const along = side === 'top' || side === 'bottom'
  const wallLength = wall.hi - wall.lo
  const width = Math.max(MIN_STAIR_WIDTH, Math.min(DEFAULT_STAIR.width, wallLength))
  const stair = { id, ...DEFAULT_STAIR, width, direction: TOWARD_HOUSE[side], ...OUTSIDE_LOOK }
  const { w, h } = stairSize(stair)
  const span = along ? w : h // how much of the wall the stair covers
  const depth = along ? h : w // and how far it stands out from it

  // where the stair's top-left corner is for a place `s` along the wall
  const cornerAt = (s) => {
    if (side === 'top') return { x: s, y: wall.coord - depth }
    if (side === 'bottom') return { x: s, y: wall.coord }
    if (side === 'left') return { x: wall.coord - depth, y: s }
    return { x: wall.coord, y: s }
  }
  const others = rooms.filter((other) => other.id !== room.id && sameLevel(other, room)).map(roomBox)
  const free = (s) => {
    const { x, y } = cornerAt(s)
    const box = houseBox(room, x, y, x + w, y + h)
    return !others.some((other) => overlaps(box, other))
  }

  // the places along the wall the stair can start at, nearest the middle first (a wall shorter than the stair has only the middle)
  const first = wall.lo
  const last = Math.max(wall.lo, wall.hi - span)
  const middle = wall.lo + (wallLength - span) / 2
  const centred = span > wallLength ? middle : Math.min(last, Math.max(first, Math.round(middle / STEP) * STEP))
  let spot = null
  if (span > wallLength) spot = free(middle) ? middle : null
  else {
    for (let k = 0; spot === null && (centred + k * STEP <= last + EPS || centred - k * STEP >= first - EPS); k++) {
      for (const s of k === 0 ? [centred] : [centred + k * STEP, centred - k * STEP]) {
        if (s >= first - EPS && s <= last + EPS && free(s)) {
          spot = s
          break
        }
      }
    }
  }
  if (spot === null) return { ok: false, why: `There is no free space along the ${sideWords} of ${room.name || 'this room'}: other rooms are in the way. Try another side, or move the rooms apart.` }
  const { x, y } = cornerAt(spot)
  return { ...stair, x: tidy(x), y: tidy(y) }
}
