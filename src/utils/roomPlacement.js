// Where, and how big, a new room starts: a tidy size, in free space as near as possible to where the plan is
// being looked at (flush against a neighbour if that is the nearest free place), never on top of another room.
import { METERS_PER_FOOT } from './units'
import { getRoomAABB } from './roomGeometry'

const EPSILON = 1e-6 // rooms that only touch don't overlap
const MIN_TOUCH = 1 // metres of shared edge when a new room is slid along a neighbour's side

// a side of a new room: a round 12 ft, or 4 m when the plan is in metres
export function newRoomSize(unit) {
  return unit === 'm' ? 4 : 12 * METERS_PER_FOOT
}

const boxOf = (room) => getRoomAABB(room) ?? { x: room.x, y: room.y, width: room.width, height: room.height }

const overlaps = (a, b) => a.x < b.x + b.width - EPSILON && a.x + a.width > b.x + EPSILON && a.y < b.y + b.height - EPSILON && a.y + a.height > b.y + EPSILON

const between = (value, low, high) => Math.min(Math.max(value, low), high)

// -> { x, y }, the top-left of a free `width` x `height` box nearest to `near` (the middle of the view), given
// the rooms already on the floor. The view's middle itself if that is free; otherwise a spot along the side of a
// room — lined up with its start, its end or as near the middle of the view as that side allows
export function findFreeSpot(rooms, width, height, near) {
  const boxes = rooms.map(boxOf)
  const wanted = { x: Math.round((near.x - width / 2) * 10) / 10, y: Math.round((near.y - height / 2) * 10) / 10 }

  const candidates = [wanted]
  boxes.forEach((box) => {
    const ys = [box.y, box.y + box.height - height, between(wanted.y, box.y - height + MIN_TOUCH, box.y + box.height - MIN_TOUCH)]
    const xs = [box.x, box.x + box.width - width, between(wanted.x, box.x - width + MIN_TOUCH, box.x + box.width - MIN_TOUCH)]
    ys.forEach((y) => candidates.push({ x: box.x + box.width, y }, { x: box.x - width, y }))
    xs.forEach((x) => candidates.push({ x, y: box.y + box.height }, { x, y: box.y - height }))
  })

  const distance = (spot) => Math.hypot(spot.x + width / 2 - near.x, spot.y + height / 2 - near.y)
  const free = candidates.filter((spot) => boxes.every((box) => !overlaps({ ...spot, width, height }, box)))
  free.sort((a, b) => distance(a) - distance(b))
  return free[0] ?? wanted // (there is always one beside the room furthest right, so the fallback is for show)
}
