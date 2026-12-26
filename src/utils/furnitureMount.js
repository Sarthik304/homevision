// Where a piece of furniture sits up and down. Most pieces stand on the floor; a few are fixed to a wall (an AC, a geyser, a
// chimney, curtains) or hang from the ceiling (a fan, a light). That is a fact about the kind of piece, so it is kept in the
// catalogue (`mount` and `elevation`, in metres) rather than on every piece in a design, which keeps old designs loading as they
// were: a piece of a kind this version does not know simply stands on the floor.

import { furnitureKind } from '../constants/furniture'
import { WALL_HEIGHT } from '../constants/levels'
import { isPlannable } from './plannable'
import { outerThickness } from './wallThickness'
import { formatLength } from './units'

const OVERHEAD_FROM = 0.9 // metres: a piece whose underside is higher than this is above where a plan is cut, so it is drawn dashed
const MIN_ROOM_FOR_WALL = 0.05 // metres

// 'floor', 'wall' or 'ceiling'
export function mountOf(type) {
  return furnitureKind(type)?.mount ?? 'floor'
}

// how high above the floor the underside of a piece is, whatever size it has been made: a ceiling piece hangs so that its top
// meets the ceiling, a wall piece stays where it was put (and is kept below the ceiling if it was made taller)
export function bottomOf(type, height) {
  const kind = furnitureKind(type)
  if (kind?.mount === 'ceiling') return Math.max(0, WALL_HEIGHT - height)
  if (kind?.mount === 'wall') return Math.max(0, Math.min(kind.elevation ?? 0, WALL_HEIGHT - height))
  return 0
}

// whether it is in your way on the floor: only pieces standing on it are (you walk under a fan, and past a curtain), and not a person
// for scale, a gate or a tree (`blocks: false` in the catalogue)
export const blocksFloor = (type) => mountOf(type) === 'floor' && furnitureKind(type)?.blocks !== false

// drawn dashed on the plan, the way a plan shows what is above the cut
export const isOverhead = (type, height) => bottomOf(type, height) >= OVERHEAD_FROM

// a line saying how it is fixed, for the size panel: "Fixed to the wall, 7.5ft up." (null for a piece on the floor)
export function mountNote(type, height, unit) {
  const mount = mountOf(type)
  if (mount === 'ceiling') return 'Hangs from the ceiling.'
  if (mount !== 'wall') return null
  const bottom = bottomOf(type, height)
  return bottom >= OVERHEAD_FROM ? `Fixed to the wall, ${formatLength(bottom, unit)} up.` : 'Hangs on the wall.'
}

// how far a wall's room-facing surface is from the room's edge: walls are drawn on the room's edge line, half inside and
// half outside it for a plain (unturned) room, and just inside it for the rest; 0 where that side has no wall
export function wallFace(room, key) {
  if (room.walls && room.walls[key] === false) return 0
  const thickness = outerThickness(room)
  return isPlannable(room) ? thickness / 2 : thickness
}

// Where a piece being added goes: the top-left `{ x, y, rotation }` it is given. A wall piece goes flush against the top or the
// bottom wall of the room (whichever is nearer `near`, or the top one without it), turned so its back is to that wall; anything
// else keeps where it was going. (Side walls are left to turning it by hand: a piece is kept inside the room by its own
// un-turned outline, which a quarter turn against a side wall would not fit.)
export function placeMounted(type, room, spot, size, near = null) {
  const top = wallFace(room, 'top')
  const bottom = wallFace(room, 'bottom')
  if (mountOf(type) !== 'wall' || room.height < size.depth + top + bottom + MIN_ROOM_FOR_WALL) return { ...spot, rotation: 0 }
  const toBottom = near ? near.y > room.height / 2 : false
  return toBottom ? { x: spot.x, y: room.height - bottom - size.depth, rotation: 180 } : { x: spot.x, y: top, rotation: 0 }
}

// A thin piece (a curtain, an AC) is hard to pick up on the plan, so its click area is made wider: -> the extra width to add to the
// click area of a piece `pixelW` x `pixelD` pixels on the plan, or undefined for a piece that is thick enough already. Only pieces
// under 0.4 m thick get it, and then only enough to make them as thick (12 px, 0.6 m) as an ordinary piece: more would let a small
// table steal clicks from the stairs or the furniture lying under it.
export const THIN_PIECE_PX = 8 // (a metre is 20 px on the plan)
export function thinPieceHitStroke(pixelW, pixelD) {
  const thickness = Math.min(pixelW, pixelD)
  return thickness < THIN_PIECE_PX ? 12 - thickness : undefined
}
