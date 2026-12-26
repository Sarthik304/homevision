// Pieces that stand outside the house: a car, a tree, a gate, a stretch of compound wall (catalogue entries with `outside: true`, see
// constants/furnitureExtras.js). They are kept the way stairs are: in the furniture list of a room, measured from that room's
// top-left corner (so they save, share, undo and travel with the plan like any other piece, and old plans are untouched), but not
// held inside it. They stand on the ground, so they are kept with a room on the ground floor, and they go with that room when it is moved.
// Framework-free, in metres, for testing.

import { furnitureKind } from '../constants/furniture'
import { levelOf } from '../constants/levels'
import { roomExtent } from './dimensionLines'
import { roomPointFromHouse, roomPointToHouse } from './sharedWalls'

export const OUTSIDE_REACH = 40 // metres: how far past its room's edges an outside piece may be put (a limit against nonsense, not a rule of the plan)
const GAP = 0.6 // metres: between the house and a piece first put beside it
const STEP = 0.5 // metres: how far along it looks for a free place
const SPACING = 0.3 // metres: between the pieces put in a row

export const isOutside = (type) => furnitureKind(type)?.outside === true
export const isFigure = (type) => furnitureKind(type)?.figure === true
export const isCustom = (type) => furnitureKind(type)?.custom === true

// how far a piece's top-left corner may go in its room's own frame: inside the room, or for an outside piece anywhere near it
export function pieceRange(type, room, width, depth) {
  if (isOutside(type)) return { minX: -OUTSIDE_REACH, maxX: room.width + OUTSIDE_REACH - width, minY: -OUTSIDE_REACH, maxY: room.height + OUTSIDE_REACH - depth }
  return { minX: 0, maxX: Math.max(0, room.width - width), minY: 0, maxY: Math.max(0, room.height - depth) }
}

// the top-left corner `x`, `y` kept to where that piece may be
export function holdPiece(type, room, x, y, width, depth) {
  const { minX, maxX, minY, maxY } = pieceRange(type, room, width, depth)
  return { x: Math.min(maxX, Math.max(minX, x)), y: Math.min(maxY, Math.max(minY, y)) }
}

// the box round a piece in house metres, however its room and it are turned: { left, right, top, bottom }
export function pieceBox(room, item) {
  const turn = ((item.rotation ?? 0) * Math.PI) / 180
  const cos = Math.cos(turn)
  const sin = Math.sin(turn)
  const cx = item.x + item.width / 2
  const cy = item.y + item.depth / 2
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => {
    const lx = (sx * item.width) / 2
    const ly = (sy * item.depth) / 2
    return roomPointToHouse(room, cx + lx * cos - ly * sin, cy + lx * sin + ly * cos)
  })
  const xs = corners.map((c) => c.x)
  const ys = corners.map((c) => c.y)
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) }
}

// every outside piece of the plan, as [{ room, item, box }]
export function outsidePieces(rooms) {
  return rooms.flatMap((room) => (room.furniture ?? []).filter((item) => isOutside(item.type)).map((item) => ({ room, item, box: pieceBox(room, item) })))
}

// the room an outside piece wanted in `room` is kept with: that room when it is on the ground floor, else a ground-floor room
// (null for a plan with none)
export function groundRoom(rooms, room) {
  if (levelOf(room) === 0) return room
  return rooms.find((r) => levelOf(r) === 0) ?? null
}

const overlaps = (a, b) => a.left < b.right - 1e-6 && b.left < a.right - 1e-6 && a.top < b.bottom - 1e-6 && b.top < a.bottom - 1e-6
const within = (box, outer) => box.left >= outer.x - 1e-6 && box.right <= outer.x + outer.width + 1e-6 && box.top >= outer.y - 1e-6 && box.bottom <= outer.y + outer.height + 1e-6

// Where a new outside piece of this size is put, as `room` has it: in a row just below the house (inside the plot when it fits there),
// starting at the house's left edge and moving along until it is clear of the outside pieces already there.
// -> { x, y, rotation } in `room`'s own frame, turned to sit square to the plan whatever way the room is turned
export function outsideSpot(rooms, room, size, plot = null) {
  const ground = rooms.filter((r) => levelOf(r) === 0)
  const extents = (ground.length ? ground : [room]).map(roomExtent)
  const house = { left: Math.min(...extents.map((e) => e.left)), right: Math.max(...extents.map((e) => e.right)), bottom: Math.max(...extents.map((e) => e.bottom)) }
  const taken = outsidePieces(rooms).map((p) => p.box)
  const limit = Math.max(house.right, house.left + size.width)
  const wanted = plot ? [(box) => within(box, plot), () => true] : [() => true]
  let box = null
  wanted.some((accept) => {
    for (let row = 0; row < 6 && !box; row++) {
      const top = house.bottom + GAP + row * (size.depth + SPACING)
      for (let left = house.left; left + size.width <= limit + 1e-6 && !box; left += STEP) {
        const candidate = { left, right: left + size.width, top, bottom: top + size.depth }
        if (accept(candidate) && !taken.some((other) => overlaps(candidate, other))) box = candidate
      }
    }
    return box !== null
  })
  box ??= { left: house.left, right: house.left + size.width, top: house.bottom + GAP, bottom: house.bottom + GAP + size.depth }
  const middle = roomPointFromHouse(room, (box.left + box.right) / 2, (box.top + box.bottom) / 2)
  return { x: middle.x - size.width / 2, y: middle.y - size.depth / 2, rotation: (((-(room.rotation ?? 0)) % 360) + 360) % 360 }
}

// a box round the house ({ left, right, top, bottom } or null) made big enough to hold the outside pieces too (for the drawing saved as SVG)
export function withOutsideExtent(extent, rooms) {
  return outsidePieces(rooms).reduce(
    (all, { box }) => (all ? { left: Math.min(all.left, box.left), right: Math.max(all.right, box.right), top: Math.min(all.top, box.top), bottom: Math.max(all.bottom, box.bottom) } : box),
    extent
  )
}
