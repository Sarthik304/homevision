// Doors in a wall that two rooms share (see roomAdjacency.js for plain rectangles side by side): this finds the
// wall of the neighbouring room that lies flush against a room's wall whatever shape or turn either room has, and
// maps a door's place along one wall to its place along the other, so a doorway is one opening in both.
// Framework-free, for testing.
import { sameLevel } from '../constants/levels'
import { getRoomWallLayout } from './wallGeometry'
import { SHARED_MIN, SHARED_TOLERANCE, roomPointToHouse, roomVectorToHouse, roomWallEdges } from './sharedWalls'

// where a wall's door offsets are measured from and the way they run, in house coordinates: { start, u, length }.
// A door's `offset` is how far along the wall it is, as a fraction of its length.
export function doorAxis(room, rooms, key) {
  const def = getRoomWallLayout(room, rooms).defs.find((d) => d.key === key)
  if (!def) return null
  const phi = def.rotation[1]
  const from = roomPointToHouse(room, def.position[0] + room.width / 2 - (def.length / 2) * Math.cos(phi), def.position[2] + room.height / 2 + (def.length / 2) * Math.sin(phi))
  const u = roomVectorToHouse(room, Math.cos(phi), -Math.sin(phi))
  return { start: from, u, length: def.length }
}

// a place along one wall -> the same place along another, as a fraction of the other's length (kept on the wall)
function carryOver(from, to) {
  return (offset) => {
    const x = from.start.x + from.u.x * offset * from.length
    const y = from.start.y + from.u.y * offset * from.length
    const along = ((x - to.start.x) * to.u.x + (y - to.start.y) * to.u.y) / to.length
    return Math.min(1, Math.max(0, along))
  }
}

// Every wall of a neighbouring room that lies flush against `room`'s wall `key`, for rooms of any shape or turn, the one
// along most of it first: [{ room, wallKey, lo, hi, length, toThem, fromThem }] — `lo`..`hi` is the stretch of this wall
// it covers (as fractions, 0-1, the way a door's offset runs) and `length` the wall's length in metres; the two functions
// carry a door's offset from this wall to theirs and back.
export function findFlushWalls(rooms, room, key) {
  const mine = roomWallEdges(room).find((e) => e.key === key)
  if (!mine || !mine.enabled) return []
  const mineAxis = doorAxis(room, rooms, key)
  if (!mineAxis) return []
  const length = Math.hypot(mine.b.x - mine.a.x, mine.b.y - mine.a.y)
  const ux = (mine.b.x - mine.a.x) / length
  const uy = (mine.b.y - mine.a.y) / length
  const found = []
  rooms.forEach((other) => {
    if (other.id === room.id || !sameLevel(other, room)) return
    roomWallEdges(other).forEach((edge) => {
      if (!edge.enabled) return
      if (edge.normal.x * mine.normal.x + edge.normal.y * mine.normal.y > -0.9995) return
      const side = (p) => (p.x - mine.a.x) * mine.normal.x + (p.y - mine.a.y) * mine.normal.y
      if (Math.abs(side(edge.a)) > SHARED_TOLERANCE || Math.abs(side(edge.b)) > SHARED_TOLERANCE) return
      const along = (p) => (p.x - mine.a.x) * ux + (p.y - mine.a.y) * uy
      const overlap = Math.min(length, Math.max(along(edge.a), along(edge.b))) - Math.max(0, Math.min(along(edge.a), along(edge.b)))
      if (overlap < SHARED_MIN) return
      const theirAxis = doorAxis(other, rooms, edge.key)
      if (!theirAxis) return
      // the stretch, along the way this wall's door offsets run
      const offsetOf = (p) => ((p.x - mineAxis.start.x) * mineAxis.u.x + (p.y - mineAxis.start.y) * mineAxis.u.y) / mineAxis.length
      const ends = [offsetOf(edge.a), offsetOf(edge.b)]
      found.push({
        room: other,
        wallKey: edge.key,
        overlap,
        lo: Math.max(0, Math.min(...ends)),
        hi: Math.min(1, Math.max(...ends)),
        length: mineAxis.length,
        toThem: carryOver(mineAxis, theirAxis),
        fromThem: carryOver(theirAxis, mineAxis),
      })
    })
  })
  return found.sort((a, b) => b.overlap - a.overlap)
}

// The wall of a neighbouring room that lies flush against `room`'s wall `key`, for rooms of any shape or turn:
// { room, wallKey, toThem, fromThem } — the two functions carry a door's offset from this wall to theirs and back —
// or null. Where several rooms touch the wall the one along most of it wins.
export function findFlushWall(rooms, room, key) {
  return findFlushWalls(rooms, room, key)[0] ?? null
}
