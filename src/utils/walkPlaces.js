// Places in the walkthrough: which room a spot is in, a good place to stand in a room, and where the front door is
// (so the walk can start there). Framework-free, for testing. Every point is in house coordinates — the x/z space
// rooms and the walk's collision segments use before the house is recentred on the grid.
import { getRoomWorldPolygon } from './quadGeometry'
import { doorSpots, resolveCollisions } from './walkGeometry'
import { levelOf } from '../constants/levels'

const NEAR_A_ROOM = 0.45 // metres: standing this close outside a room's outline (in its doorway, on its wall) still counts as in it
const PROBE = 0.5 // metres either side of a doorway: is there a room on that side?
const STAND_INSIDE = [0.9, 0.7, 0.55] // metres in from the door's wall to stand, tried in turn (the first that is inside a room wins)
const SPOT_GRID = 14 // samples across a room when looking for its roomiest spot
const WALL_REACH = 0.6 // metres: a doorway counts as in a room's outer wall when its middle is this close to the room's outline

const outlines = new WeakMap() // room -> its outline as [{ x, z }]

// the outline of any room (rectangle, L-shaped or four-sided, turned or not) as points in house coordinates
export function outlineOf(room) {
  let outline = outlines.get(room)
  if (!outline) {
    outline = getRoomWorldPolygon(room).map(({ x, y }) => ({ x, z: y }))
    outlines.set(room, outline)
  }
  return outline
}

export function insideOutline(x, z, outline) {
  let inside = false
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const a = outline[i]
    const b = outline[j]
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside
  }
  return inside
}

// the edge of `outline` nearest (x, z): how far away it is and the unit normal of the edge ({ nx, nz }, one of its two sides)
export function nearestEdge(x, z, outline) {
  let best = { distance: Infinity, nx: 0, nz: 0 }
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i]
    const b = outline[(i + 1) % outline.length]
    const dx = b.x - a.x
    const dz = b.z - a.z
    const lengthSq = dx * dx + dz * dz
    if (lengthSq < 1e-9) continue
    const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / lengthSq))
    const distance = Math.hypot(x - (a.x + t * dx), z - (a.z + t * dz))
    if (distance < best.distance) {
      const length = Math.sqrt(lengthSq)
      best = { distance, nx: -dz / length, nz: dx / length }
    }
  }
  return best
}

// The room on floor `level` that (x, z) is in: the one whose outline holds it, else the nearest one within a step of it
// (the doorway between two rooms, or a wall), else null (outside the house).
export function roomAt(rooms, level, x, z) {
  let nearest = null
  let nearestDistance = NEAR_A_ROOM
  for (const room of rooms) {
    if (levelOf(room) !== level) continue
    const outline = outlineOf(room)
    if (insideOutline(x, z, outline)) return room
    const { distance } = nearestEdge(x, z, outline)
    if (distance < nearestDistance) {
      nearest = room
      nearestDistance = distance
    }
  }
  return nearest
}

// what a room is called on screen
export const roomTitle = (room) => room?.name?.trim() || 'Room'

// The roomiest place to stand in `room`: the point inside it furthest from every wall (an L-shaped room's middle can be in its
// notch, so the middle of its box won't do), nudged clear of furniture and walls by `segments`, the floor's solid things.
export function roomSpot(room, segments = []) {
  const outline = outlineOf(room)
  const xs = outline.map((p) => p.x)
  const zs = outline.map((p) => p.z)
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)]
  const [z0, z1] = [Math.min(...zs), Math.max(...zs)]
  const middle = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 }
  let best = { ...middle, score: -Infinity }
  for (let i = 0; i < SPOT_GRID; i++) {
    for (let j = 0; j < SPOT_GRID; j++) {
      const x = x0 + ((i + 0.5) / SPOT_GRID) * (x1 - x0)
      const z = z0 + ((j + 0.5) / SPOT_GRID) * (z1 - z0)
      if (!insideOutline(x, z, outline)) continue
      // how much room it has (the distance to the nearest wall), a little favouring the middle where several spots are as roomy
      const score = nearestEdge(x, z, outline).distance - 0.02 * Math.hypot(x - middle.x, z - middle.z)
      if (score > best.score) best = { x, z, score }
    }
  }
  const nudged = resolveCollisions({ x: best.x, z: best.z }, segments)
  return insideOutline(nudged.x, nudged.z, outline) ? nudged : { x: best.x, z: best.z }
}

// every door of the house by id, for reading its kind
function doorsById(rooms) {
  const byId = new Map()
  rooms.forEach((room) => {
    ;(room.doors ?? []).forEach((door) => byId.set(door.id, door))
    ;(room.interiorWalls ?? []).forEach((wall) => (wall.doors ?? []).forEach((door) => byId.set(door.id, door)))
  })
  return byId
}

const roomHolding = (rooms, level, x, z) => rooms.find((room) => levelOf(room) === level && insideOutline(x, z, outlineOf(room)))

// A doorway in the house's outer wall, as { x, z, nx, nz, door }: where it is and which way is in (a unit direction).
// Not an outer one: a doorway with a room on both sides of it (or on neither), or one in a wall inside a room.
function outerDoorways(rooms, level) {
  const onLevel = rooms.filter((room) => levelOf(room) === level)
  const doors = doorsById(rooms)
  const found = []
  doorSpots(rooms).forEach((spot) => {
    if (spot.level !== level) return
    // the room outline nearest this doorway tells which way the wall runs
    let wall = { distance: Infinity }
    onLevel.forEach((room) => {
      const edge = nearestEdge(spot.x, spot.z, outlineOf(room))
      if (edge.distance < wall.distance) wall = edge
    })
    if (wall.distance > WALL_REACH) return
    const sideA = Boolean(roomHolding(rooms, level, spot.x + wall.nx * PROBE, spot.z + wall.nz * PROBE))
    const sideB = Boolean(roomHolding(rooms, level, spot.x - wall.nx * PROBE, spot.z - wall.nz * PROBE))
    if (sideA === sideB) return
    const sign = sideA ? 1 : -1
    found.push({ x: spot.x, z: spot.z, nx: wall.nx * sign, nz: wall.nz * sign, door: doors.get(spot.id) ?? null, width: spot.width })
  })
  return found
}

// Where a walk through the house starts: just inside its front door, facing in, as { x, z, yaw, door } (`door` is what to call
// it: 'main door' or 'entrance'), or null when floor `level` has no door to the outside. The front door is the Main door, if
// there is one, else the outer door nearest the bottom of the plan (where a plan puts its entrance); of several, the lowest
// on the plan, then the widest. `segments` are the floor's solid things, so you are never put inside furniture.
export function findEntrance(rooms, level, segments = []) {
  const doorways = outerDoorways(rooms, level)
  if (doorways.length === 0) return null
  const rank = (d) => (d.door?.preset === 'main' ? 1 : 0)
  doorways.sort((a, b) => rank(b) - rank(a) || b.z - a.z || b.width - a.width)
  for (const doorway of doorways) {
    for (const inside of STAND_INSIDE) {
      const at = resolveCollisions({ x: doorway.x + doorway.nx * inside, z: doorway.z + doorway.nz * inside }, segments)
      if (!roomHolding(rooms, level, at.x, at.z)) continue
      // yaw 0 faces -Z, and you face (-sin yaw, -cos yaw): turn to face the way in
      return { x: at.x, z: at.z, yaw: Math.atan2(-doorway.nx, -doorway.nz), door: doorway.door?.preset === 'main' ? 'main door' : 'entrance' }
    }
  }
  return null
}
