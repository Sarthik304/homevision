// Detects when two rectangular, unrotated rooms sit flush against each other along one edge, so
// useHouseStore can keep a shared doorway in sync between both rooms. (How the walls between rooms
// are built is wallPlan.js's job, and handles partial overlaps and L-shaped rooms too.)
export const WALL_ADJACENCY = { right: 'left', left: 'right', top: 'bottom', bottom: 'top' }
export const ADJACENCY_TOLERANCE = 0.05 // meters, max gap to count two boundary walls as flush/shared

import { sameLevel } from '../constants/levels'

// a room with no `shape` at all is a plain rect (the two seed rooms predate the `shape` field)
export function isPlainRect(room) {
  return (room.shape ?? 'rect') === 'rect'
}

// every neighboring room whose wall sits flush against room's wallKey edge (rect rooms only), each with the stretch of
// this wall it covers, as fractions (0-1) of the wall, and this wall's length in metres:
// [{ room, wallKey, lo, hi, length }]. A wall can have several neighbours side by side; a door only goes through to the
// one whose stretch it is in.
export function findAdjacentWalls(rooms, room, wallKey) {
  if (!isPlainRect(room) || room.rotation) return []
  const otherWallKey = WALL_ADJACENCY[wallKey]
  if (!otherWallKey) return []
  const alongY = wallKey === 'right' || wallKey === 'left'
  const length = alongY ? room.height : room.width
  const origin = alongY ? room.y : room.x
  return rooms
    .filter((r) => {
      if (r.id === room.id || !sameLevel(r, room)) return false // a room on another floor is never a neighbour
      if (!isPlainRect(r) || r.rotation) return false
      if (!(r.walls ?? { top: true, bottom: true, left: true, right: true })[otherWallKey]) return false
      if (alongY) {
        const near = wallKey === 'right' ? room.x + room.width : room.x
        const far = wallKey === 'right' ? r.x : r.x + r.width
        if (Math.abs(near - far) > ADJACENCY_TOLERANCE) return false
        return Math.min(room.y + room.height, r.y + r.height) - Math.max(room.y, r.y) > 0
      }
      const near = wallKey === 'bottom' ? room.y + room.height : room.y
      const far = wallKey === 'bottom' ? r.y : r.y + r.height
      if (Math.abs(near - far) > ADJACENCY_TOLERANCE) return false
      return Math.min(room.x + room.width, r.x + r.width) - Math.max(room.x, r.x) > 0
    })
    .map((r) => {
      const from = alongY ? Math.max(room.y, r.y) : Math.max(room.x, r.x)
      const to = alongY ? Math.min(room.y + room.height, r.y + r.height) : Math.min(room.x + room.width, r.x + r.width)
      return { room: r, wallKey: otherWallKey, lo: (from - origin) / length, hi: (to - origin) / length, length }
    })
}

// finds the neighboring room whose wall sits flush against room's wallKey edge (rect rooms only): the first of them
export function findAdjacentWall(rooms, room, wallKey) {
  const first = findAdjacentWalls(rooms, room, wallKey)[0]
  return first ? { room: first.room, wallKey: first.wallKey } : null
}
