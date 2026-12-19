// Stairs: a straight flight in a room that climbs to the floor above. A stair is { id, x, y, width, length,
// direction } — `x`/`y` are where its footprint's top-left corner is, in metres from the room's own top-left,
// `width` is across the flight, `length` along it, and `direction` ('n' | 'e' | 's' | 'w') is the way it
// RISES (toward the top / right / bottom / left of the plan). The footprint is width x length for n/s and
// length x width for e/w. Stairs work in rooms that aren't rotated. Framework-free, for testing.
import { STOREY_HEIGHT, levelOf } from '../constants/levels'

export const STAIR_STEPS = 18 // risers per flight: about 18 cm each over a 3.2 m storey
export const STAIR_RISER = STOREY_HEIGHT / STAIR_STEPS
export const MIN_STAIR_WIDTH = 0.6
export const MAX_STAIR_WIDTH = 3
export const MIN_STAIR_LENGTH = 1.5
export const MAX_STAIR_LENGTH = 10
export const STAIR_DIRECTIONS = ['n', 'e', 's', 'w']
export const DEFAULT_STAIR = { width: 1, length: 4.5, direction: 'n' }

// the way each direction points on the plan (y grows downward)
const HEADING = { n: { x: 0, y: -1 }, e: { x: 1, y: 0 }, s: { x: 0, y: 1 }, w: { x: -1, y: 0 } }
export const stairHeading = (direction) => HEADING[direction] ?? HEADING.n

// footprint size on the plan
export function stairSize(stair) {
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

// how far along the flight a point is: 0 at the foot, 1 at the head, clamped (house coordinates)
export function stairProgress(room, stair, px, py) {
  const { x0, y0, x1, y1 } = stairRect(room, stair)
  const heading = stairHeading(stair.direction)
  const length = heading.x !== 0 ? x1 - x0 : y1 - y0
  const along = heading.x !== 0 ? (heading.x > 0 ? px - x0 : x1 - px) : heading.y > 0 ? py - y0 : y1 - py
  return Math.max(0, Math.min(1, along / length))
}

// how high above the floor the flight's surface is at (px, py): a smooth ramp, for walking
export const stairRampHeight = (room, stair, px, py) => stairProgress(room, stair, px, py) * STOREY_HEIGHT

// a stair brought back within its limits and inside its room: sizes kept in range, footprint kept in the room
export function clampStair(room, stair) {
  const width = Math.max(MIN_STAIR_WIDTH, Math.min(MAX_STAIR_WIDTH, stair.width))
  const length = Math.max(MIN_STAIR_LENGTH, Math.min(MAX_STAIR_LENGTH, stair.length))
  const direction = STAIR_DIRECTIONS.includes(stair.direction) ? stair.direction : DEFAULT_STAIR.direction
  const { w, h } = stairSize({ width, length, direction })
  return {
    ...stair,
    width,
    length,
    direction,
    x: Math.max(0, Math.min(room.width - w, stair.x)),
    y: Math.max(0, Math.min(room.height - h, stair.y)),
  }
}

export const insideRect = (rect, px, py) => px >= rect.x0 && px <= rect.x1 && py >= rect.y0 && py <= rect.y1

// Every stair in the house as { level, room, stair, rect } — where it starts, and its footprint.
export function allStairs(rooms) {
  return rooms.flatMap((room) => (room.stairs ?? []).map((stair) => ({ level: levelOf(room), room, stair, rect: stairRect(room, stair) })))
}

// The openings a room on the floor above must leave in its floor: the footprints of the stairs below that
// come up through it, cut to the room's own outline box. [{ x0, y0, x1, y1 }] in house coordinates.
export function stairwellsFor(rooms, room) {
  const level = levelOf(room)
  if (level === 0) return []
  const box = { x0: room.x, y0: room.y, x1: room.x + room.width, y1: room.y + room.height }
  return allStairs(rooms)
    .filter((s) => s.level === level - 1)
    .map((s) => ({
      x0: Math.max(box.x0, s.rect.x0),
      y0: Math.max(box.y0, s.rect.y0),
      x1: Math.min(box.x1, s.rect.x1),
      y1: Math.min(box.y1, s.rect.y1),
    }))
    .filter((hole) => hole.x1 - hole.x0 > 0.01 && hole.y1 - hole.y0 > 0.01)
}

// The openings stairs make in the floor of `room`, as outlines (lists of {x, y} points, in metres from the
// room's top-left) ready to cut out of its floor. Usually a rectangle; where an opening would run into the
// notch of an L-shaped room — where there is no floor to cut — that part is left out, which can make the
// outline an L itself, or drop the opening altogether.
export function stairwellOutlines(rooms, room) {
  const rectPoints = ({ x0, y0, x1, y1 }) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]
  return stairwellsFor(rooms, room).flatMap((hole) => {
    const local = { x0: hole.x0 - room.x, y0: hole.y0 - room.y, x1: hole.x1 - room.x, y1: hole.y1 - room.y }
    if (room.shape !== 'L') return [rectPoints(local)]
    // the L's notch is its top-right corner; the part of the opening inside it is always anchored at the opening's own top-right
    const cutX = Math.max(local.x0, room.width - room.notchWidth)
    const cutY = Math.min(local.y1, room.notchHeight)
    if (cutX >= local.x1 || cutY <= local.y0) return [rectPoints(local)] // clear of the notch
    const fullWidth = cutX <= local.x0
    const fullHeight = cutY >= local.y1
    if (fullWidth && fullHeight) return [] // entirely over the notch: no floor there
    if (fullWidth) return [rectPoints({ ...local, y0: cutY })]
    if (fullHeight) return [rectPoints({ ...local, x1: cutX })]
    return [[{ x: local.x0, y: local.y0 }, { x: cutX, y: local.y0 }, { x: cutX, y: cutY }, { x: local.x1, y: cutY }, { x: local.x1, y: local.y1 }, { x: local.x0, y: local.y1 }]]
  })
}

// the four edges of a footprint, as segments, named by what they are on the flight
export function stairEdges(rect, direction) {
  const edge = (ax, ay, bx, by) => ({ ax, az: ay, bx, bz: by })
  const north = edge(rect.x0, rect.y0, rect.x1, rect.y0)
  const south = edge(rect.x0, rect.y1, rect.x1, rect.y1)
  const west = edge(rect.x0, rect.y0, rect.x0, rect.y1)
  const east = edge(rect.x1, rect.y0, rect.x1, rect.y1)
  const heading = stairHeading(direction)
  const head = heading.y < 0 ? north : heading.y > 0 ? south : heading.x > 0 ? east : west // where you step off at the top
  const foot = heading.y < 0 ? south : heading.y > 0 ? north : heading.x > 0 ? west : east // where you step on at the bottom
  const sides = heading.x !== 0 ? [north, south] : [west, east]
  return { head, foot, sides }
}
