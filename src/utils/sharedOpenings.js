// Doorways and windows in a wall two rooms share are one opening through both halves of it: each room lists the opening
// (same id), and the two stay in step. Which neighbour a doorway goes through to depends on where along the wall it
// is — a wall can border several rooms, or a room and the outside — so it is worked out from the doorway's place,
// each time it is added or moved, and a doorway that is not over any neighbour's stretch of the wall is the room's own.
// Framework-free, for testing.
import { findAdjacentWalls } from './roomAdjacency'
import { findFlushWalls } from './sharedDoors'
import { openingRange } from './wallPlan2d'

// what a shared doorway or window has in common in both rooms (its place along each wall is worked out, not copied)
export const SHARED_FIELDS = { doors: ['width', 'flip', 'preset'], windows: ['width', 'height', 'sill', 'preset'] }
export const OPENING_KINDS = Object.keys(SHARED_FIELDS)

const FIT_TOLERANCE = 0.02 // metres: how far an opening may overhang a neighbour's stretch of the wall and still be through to it
const ALIGNED_WITHIN = 0.05 // metres: how far apart the two halves of a shared opening may be and still be one opening

// converts an opening's offset on room's wallKey edge to the equivalent offset on otherRoom's wall (plain rooms side by side)
function mirrorOffset(room, wallKey, offset, otherRoom) {
  const raw =
    wallKey === 'top' || wallKey === 'bottom'
      ? (room.x + offset * room.width - otherRoom.x) / otherRoom.width
      : (room.y + offset * room.height - otherRoom.y) / otherRoom.height
  return Math.min(1, Math.max(0, raw))
}

// Every neighbour whose wall lies flush against room's wall `wallKey`, as [{ room, wallKey, lo, hi, length, toThem,
// fromThem }]: `lo`..`hi` is the stretch of this wall it covers (fractions, the way offsets run), `length` this wall's
// length in metres, and the two functions carry an offset from this wall to theirs and back. Plain rectangles side by
// side, or rooms of any shape and turn whose walls lie flush.
export function adjacentWalls(rooms, room, wallKey) {
  const plain = findAdjacentWalls(rooms, room, wallKey)
  if (plain.length === 0) return findFlushWalls(rooms, room, wallKey)
  return plain.map((p) => ({
    ...p,
    toThem: (offset) => mirrorOffset(room, wallKey, offset, p.room),
    fromThem: (offset) => mirrorOffset(p.room, p.wallKey, offset, room),
  }))
}

// where an opening really is on a wall `length` long, as fractions of it: from, to and middle (one at the very end of a wall is pushed in to fit)
function placeOf(length, offset, width) {
  const [start, end] = openingRange(length, { offset, width })
  return { from: start / length, to: end / length, middle: (start + end) / 2 / length }
}

// does an opening of `width` at `offset` lie wholly within the stretch `link` covers of the wall?
function fitsWithin(link, offset, width) {
  const { from, to } = placeOf(link.length, offset, width)
  const slack = FIT_TOLERANCE / link.length
  return from >= link.lo - slack && to <= link.hi + slack
}

// The neighbour an opening of `width` at `offset` on room's wall `wallKey` goes through to: the one whose stretch of the
// wall it lies wholly within, as { ...adjacentWalls entry, middle } (`middle`: where its middle is, as a fraction of this
// wall). null when it is not wholly over any neighbour: it is then the room's own, a doorway to the outside (or to
// something that has no wall there).
export function partnerFor(rooms, room, wallKey, offset, width) {
  const link = adjacentWalls(rooms, room, wallKey).find((option) => fitsWithin(option, offset, width))
  return link ? { ...link, middle: placeOf(link.length, offset, width).middle } : null
}

// after room's geometry changes, realigns its shared doorways and windows to the neighbour that has the other half
export function resyncSharedOpenings(rooms, room) {
  let current = rooms
  OPENING_KINDS.forEach((key) => {
    const self = current.find((r) => r.id === room.id)
    let changed = false
    const list = (self[key] ?? []).map((item) => {
      const holder = current.find((r) => r.id !== self.id && (r[key] ?? []).some((i) => i.id === item.id))
      if (!holder) return item
      const partnerItem = holder[key].find((i) => i.id === item.id)
      const link = adjacentWalls(current, self, item.wall).find((a) => a.room.id === holder.id && a.wallKey === partnerItem.wall)
      if (!link) return item
      changed = true
      const next = { ...item, offset: link.fromThem(partnerItem.offset) }
      SHARED_FIELDS[key].forEach((field) => {
        if (partnerItem[field] === undefined) delete next[field]
        else next[field] = partnerItem[field]
      })
      return next
    })
    if (changed) current = current.map((r) => (r.id === room.id ? { ...r, [key]: list } : r))
  })
  return current
}

// an opening (a door or window, `key`) in one of room's boundary walls; where it is over a neighbour's stretch of the wall
// the same opening, with the same id, goes into theirs too, so it is one opening through both halves of the wall
export function withSharedOpening(rooms, roomId, wall, key, item) {
  const room = rooms.find((r) => r.id === roomId)
  if (!room) return rooms
  const partner = partnerFor(rooms, room, wall, item.offset, item.width)
  return rooms.map((r) => {
    if (r.id === roomId) return { ...r, [key]: [...(r[key] ?? []), { ...item, wall }] }
    if (partner && r.id === partner.room.id) return { ...r, [key]: [...(r[key] ?? []), { ...item, wall: partner.wallKey, offset: partner.toThem(partner.middle) }] }
    return r
  })
}

// Changes an opening in room, and keeps the other half in step: its place along their wall is carried across, and as the
// opening moves from one neighbour's stretch of the wall to another's — or off any — the other half moves with it:
// taken out of the room it has left and put into the one it is now over.
export function updateSharedOpening(rooms, roomId, key, id, updates) {
  const room = rooms.find((r) => r.id === roomId)
  const item = (room?.[key] ?? []).find((i) => i.id === id)
  if (!item) return rooms
  const next = { ...item, ...updates }
  const partner = partnerFor(rooms, room, item.wall, next.offset, next.width)
  const moved = updates.offset !== undefined || updates.width !== undefined
  const shared = Object.fromEntries(SHARED_FIELDS[key].filter((field) => updates[field] !== undefined).map((field) => [field, updates[field]]))
  return rooms.map((r) => {
    if (r.id === roomId) return { ...r, [key]: (r[key] ?? []).map((i) => (i.id === id ? next : i)) }
    const holds = (r[key] ?? []).some((i) => i.id === id)
    if (partner && r.id === partner.room.id) {
      if (holds) {
        return { ...r, [key]: r[key].map((i) => (i.id !== id ? i : { ...i, ...shared, ...(moved ? { offset: partner.toThem(partner.middle) } : {}) })) }
      }
      return { ...r, [key]: [...(r[key] ?? []), { ...next, wall: partner.wallKey, offset: partner.toThem(partner.middle) }] }
    }
    return holds ? { ...r, [key]: r[key].filter((i) => i.id !== id) } : r
  })
}

// takes an opening out of every room that has it: both halves of a shared one
export const withoutOpening = (rooms, key, id) => rooms.map((r) => ({ ...r, [key]: (r[key] ?? []).filter((i) => i.id !== id) }))

// Mends doorways and windows that were saved with a half they should not have: one dragged along a wall past the end of a
// neighbour's stretch used to leave the neighbour's half pinned to the end of its wall, a doorway into that room where
// there was none. Where the two halves of a shared opening are not in the same place and one of them is not over the
// other room at all, the other half is the stray, and is taken out. Anything else is left as it is.
export function repairSharedOpenings(rooms) {
  if (!Array.isArray(rooms)) return rooms
  let current = rooms
  OPENING_KINDS.forEach((key) => {
    const holders = new Map()
    current.forEach((r) => (r[key] ?? []).forEach((i) => holders.set(i.id, [...(holders.get(i.id) ?? []), r.id])))
    holders.forEach((roomIds, id) => {
      if (roomIds.length !== 2) return
      const [a, b] = roomIds.map((roomId) => current.find((r) => r.id === roomId))
      const itemA = a[key].find((i) => i.id === id)
      const itemB = b[key].find((i) => i.id === id)
      const link = adjacentWalls(current, a, itemA.wall).find((o) => o.room.id === b.id && o.wallKey === itemB.wall)
      const back = adjacentWalls(current, b, itemB.wall).find((o) => o.room.id === a.id && o.wallKey === itemA.wall)
      if (!link || !back) return
      const aMiddleOnB = link.toThem(placeOf(link.length, itemA.offset, itemA.width).middle)
      const bMiddleOnB = placeOf(back.length, itemB.offset, itemB.width).middle
      if (Math.abs(aMiddleOnB - bMiddleOnB) * back.length <= ALIGNED_WITHIN) return // one opening: nothing to mend
      const aOverB = fitsWithin(link, itemA.offset, itemA.width)
      const bOverA = fitsWithin(back, itemB.offset, itemB.width)
      const stray = aOverB && !bOverA ? a : bOverA && !aOverB ? b : null // (the one that is over the other room is the stray: its twin never was)
      if (!stray) return
      current = current.map((r) => (r.id === stray.id ? { ...r, [key]: r[key].filter((i) => i.id !== id) } : r))
    })
  })
  return current
}
