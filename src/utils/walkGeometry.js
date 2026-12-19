// Pure collision math for the first-person walkthrough (framework-free, unit-testable). Walls and
// furniture become 2D segments in "house" coordinates — the same x/z space rooms use before
// HouseViewer recenters the house on the grid — and the player is a circle that gets pushed out
// of any segment it overlaps, which also makes it slide along walls instead of sticking to them.
import { INTERIOR_WALL_THICKNESS, faceDepthAt, farFaceDepth, getRoomWallLayout, wallInwardSign } from './wallGeometry'
import { isPlannable } from './wallPlan'
import { DOOR_LEAF_HOLD, DOOR_LEAF_THICKNESS, ownedDoors } from './doorLeaf'
import { openingRange } from './wallPlan2d'
import { levelOf } from '../constants/levels'
import { allStairs, stairEdges } from './stairs'

export const PLAYER_RADIUS = 0.25 // meters, how close the player can get to a wall
export const EYE_HEIGHT = 1.6 // meters
export const WALK_SPEED = 2 // m/s
export const RUN_SPEED = 4 // m/s
const EPS = 0.001
const DEFAULT_WALLS = { top: true, bottom: true, left: true, right: true }

// rotates (x, z) about the Y axis by phi, the same convention three.js's rotation.y uses
function rotY(x, z, phi) {
  const cos = Math.cos(phi)
  const sin = Math.sin(phi)
  return { x: x * cos + z * sin, z: -x * sin + z * cos }
}

// a point in a room's own local frame (relative to its center) -> house coordinates, undoing the
// room's rotation exactly the way Room3D's outer group applies it
function roomLocalToHouse(room, lx, lz) {
  const rotated = rotY(lx, lz, -((room.rotation ?? 0) * Math.PI) / 180)
  return { x: room.x + room.width / 2 + rotated.x, z: room.y + room.height / 2 + rotated.z }
}

// [start, end] stretches of a wall (0..length) left solid once its door gaps are cut out — windows
// aren't listed here on purpose, they stay blocked since you can't walk through glass
function solidRanges(length, doors) {
  const gaps = doors
    .map((d) => {
      const w = Math.min(d.width, length)
      const start = Math.max(0, d.offset * length - w / 2)
      return [start, Math.min(length, start + w)]
    })
    .sort((a, b) => a[0] - b[0])

  const ranges = []
  let cursor = 0
  gaps.forEach(([start, end]) => {
    if (start - cursor > EPS) ranges.push([cursor, start])
    cursor = Math.max(cursor, end)
  })
  if (length - cursor > EPS) ranges.push([cursor, length])
  return ranges
}

// the parts of two sorted lists of [start, end] ranges that are in both
function overlapOf(first, second) {
  const out = []
  first.forEach(([a0, a1]) => second.forEach(([b0, b1]) => {
    const from = Math.max(a0, b0)
    const to = Math.min(a1, b1)
    if (to - from > EPS) out.push([from, to])
  }))
  return out
}

// one wall (laid out the way Room3D's WallWithOpenings places it: centered at `position`, running
// along its own local X, turned by rotationY) -> one segment per solid stretch between its doors, and, when
// `built` (the stretches the wall is actually built along) is given, only along those
function wallSegments(room, position, rotationY, length, thickness, doors, built = null) {
  const solid = solidRanges(length, doors)
  return (built ? overlapOf(solid, built) : solid).map(([from, to]) => {
    const a = rotY(from - length / 2, 0, rotationY)
    const b = rotY(to - length / 2, 0, rotationY)
    const start = roomLocalToHouse(room, position[0] + a.x, position[2] + a.z)
    const end = roomLocalToHouse(room, position[0] + b.x, position[2] + b.z)
    return { ax: start.x, az: start.z, bx: end.x, bz: end.z, r: thickness / 2 }
  })
}

// A door's leaf standing open, as the segment from its hinge to its tip: hinged at the start of its opening, square
// to the wall and out to the wall's side `side` (+1 or -1 along its own z), `depth` from the wall's middle.
function leafSegment(room, position, rotationY, length, depth, side, door) {
  const [start, end] = openingRange(length, door)
  const out = rotY(0, side, rotationY)
  const along = rotY(start + DOOR_LEAF_HOLD - length / 2, 0, rotationY)
  const hingeX = position[0] + along.x + out.x * depth
  const hingeZ = position[2] + along.z + out.z * depth
  const reach = end - start - DOOR_LEAF_HOLD
  const hinge = roomLocalToHouse(room, hingeX, hingeZ)
  const tip = roomLocalToHouse(room, hingeX + out.x * reach, hingeZ + out.z * reach)
  return { ax: hinge.x, az: hinge.z, bx: tip.x, bz: tip.z, r: DOOR_LEAF_THICKNESS / 2 }
}

// a furniture item's 4 footprint edges (zero-thickness segments), honoring its own rotation
function furnitureSegments(room, item) {
  const cx = item.x + item.width / 2 - room.width / 2
  const cz = item.y + item.depth / 2 - room.height / 2
  const phi = -((item.rotation ?? 0) * Math.PI) / 180
  const hw = item.width / 2
  const hd = item.depth / 2
  const corners = [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
  ].map(([lx, lz]) => {
    const p = rotY(lx, lz, phi)
    return roomLocalToHouse(room, cx + p.x, cz + p.z)
  })
  return corners.map((from, i) => {
    const to = corners[(i + 1) % corners.length]
    return { ax: from.x, az: from.z, bx: to.x, bz: to.z, r: 0 }
  })
}

// every solid thing you can bump into: boundary walls, interior walls (each minus its doors) and furniture
export function buildWalkSegments(rooms, level = null) {
  const segments = []
  rooms.forEach((room) => {
    if (level !== null && levelOf(room) !== level) return // only what is on the floor being walked
    const walls = room.walls ?? DEFAULT_WALLS
    const { defs, thicknessByKey, boundaryThickness } = getRoomWallLayout(room, rooms)
    const doors = room.doors ?? []

    defs
      .filter((def) => walls[def.key])
      .forEach((def) => {
        segments.push(
          ...wallSegments(
            room,
            def.position,
            def.rotation[1],
            def.length,
            thicknessByKey[def.key] ?? boundaryThickness,
            doors.filter((d) => d.wall === def.key),
            // a wall of a room that isn't planned with its neighbours is only there where it isn't shared away
            isPlannable(room) ? null : def.layers.map((l) => [Math.max(0, l.s0), Math.min(def.length, l.s1)])
          )
        )
        // each door's leaf stands open square to the wall, so it is something to bump into too
        ownedDoors(room, rooms)
          .filter((d) => d.wall === def.key)
          .forEach((door) => {
            // a door set to open the other way hangs on the far face of the wall and swings out of the room
            const home = wallInwardSign(def.position, def.rotation[1])
            const side = door.flip ? -home : home
            const [start, end] = openingRange(def.length, door)
            const middle = (start + end) / 2
            const depth = door.flip ? farFaceDepth(def, middle) : faceDepthAt(def.layers, middle, side) // (less where a neighbour shares the wall)
            segments.push(leafSegment(room, def.position, def.rotation[1], def.length, depth, side, door))
          })
      })

    ;(room.interiorWalls ?? []).forEach((wall) => {
      const dx = wall.x2 - wall.x1
      const dy = wall.y2 - wall.y1
      const length = Math.hypot(dx, dy)
      if (length < 0.01) return
      const position = [(wall.x1 + wall.x2) / 2 - room.width / 2, 0, (wall.y1 + wall.y2) / 2 - room.height / 2]
      const rotationY = Math.atan2(-dy, dx)
      const thickness = wall.thickness ?? INTERIOR_WALL_THICKNESS
      segments.push(...wallSegments(room, position, rotationY, length, thickness, wall.doors ?? []))
      // a door in a wall inside the room swings to the wall's left-hand side as drawn, where the plan puts the door
      ;(wall.doors ?? []).forEach((door) => segments.push(leafSegment(room, position, rotationY, length, thickness / 2, door.flip ? -1 : 1, door)))
    })

    ;(room.furniture ?? []).forEach((item) => {
      segments.push(...furnitureSegments(room, item))
    })
  })
  return segments
}

const STAIR_RAIL_RADIUS = 0.04

// What a flight of stairs blocks on a given floor, as segments:
//  - on the floor it starts from: its sides, and its head (nobody walks in from under the floor above);
//  - on the floor it climbs to: its sides and its foot, leaving the head open — the way on and off.
// (an L-shaped stair's sides run round its landing as well)
export function buildStairSegments(rooms, level) {
  const segments = []
  allStairs(rooms).forEach(({ level: from, flights, turn }) => {
    const { head, foot, sides } = stairEdges(flights)
    // (a spiral's foot and head are a few edges each; the others' are one)
    const blocked = from === level ? [...sides, ...[].concat(head)] : from + 1 === level ? [...sides, ...[].concat(foot)] : []
    blocked.forEach((edge) => {
      // (a stair in a turned room is worked out in the room's own frame, and its edges carried into the house)
      const a = turn ? turn(edge.ax, edge.az) : { x: edge.ax, y: edge.az }
      const b = turn ? turn(edge.bx, edge.bz) : { x: edge.bx, y: edge.bz }
      segments.push({ ax: a.x, az: a.y, bx: b.x, bz: b.y, r: STAIR_RAIL_RADIUS })
    })
  })
  return segments
}

// everything solid on one floor for the walkthrough: its walls, doors, furniture and the stairs' sides
export function buildLevelSegments(rooms, level) {
  return [...buildWalkSegments(rooms, level), ...buildStairSegments(rooms, level)]
}

// pushes a circle at `pos` out of every segment it overlaps; a few passes so being squeezed into a
// corner between two walls settles instead of jittering
export function resolveCollisions(pos, segments, radius = PLAYER_RADIUS) {
  let { x, z } = pos
  for (let pass = 0; pass < 3; pass++) {
    let moved = false
    for (const s of segments) {
      const dx = s.bx - s.ax
      const dz = s.bz - s.az
      const lengthSq = dx * dx + dz * dz
      const t = lengthSq < 1e-9 ? 0 : Math.min(1, Math.max(0, ((x - s.ax) * dx + (z - s.az) * dz) / lengthSq))
      const nearestX = s.ax + t * dx
      const nearestZ = s.az + t * dz
      let ox = x - nearestX
      let oz = z - nearestZ
      const dist = Math.hypot(ox, oz)
      const minDist = radius + s.r
      if (dist >= minDist) continue

      if (dist < 1e-6) {
        // dead on the segment — no direction to be pushed along, so use its own normal
        const length = Math.sqrt(lengthSq) || 1
        ox = -dz / length
        oz = dx / length
      } else {
        ox /= dist
        oz /= dist
      }
      x = nearestX + ox * minDist
      z = nearestZ + oz * minDist
      moved = true
    }
    if (!moved) break
  }
  return { x, z }
}

// distance from (x, z) to the segment, minus the segment's own thickness (negative when inside it)
function gapToSegment(x, z, s) {
  const dx = s.bx - s.ax
  const dz = s.bz - s.az
  const lengthSq = dx * dx + dz * dz
  const t = lengthSq < 1e-9 ? 0 : Math.min(1, Math.max(0, ((x - s.ax) * dx + (z - s.az) * dz) / lengthSq))
  return Math.hypot(x - (s.ax + t * dx), z - (s.az + t * dz)) - s.r
}

const LOOK_AROUND_STEPS = 4 // directions tried: along the house's own grid, a quarter turn apart
const LOOK_AHEAD = 12 // metres
const LOOK_STEP = 0.1

// Which way to face when a walkthrough starts: of the four ways along the house's grid, the one with the
// longest clear view, so you begin looking along a room or out through a doorway instead of at the
// nearest wall. (Trying every angle would aim you at the far corner, the longest line in any room.) Yaw follows the
// walkthrough's convention (0 faces -Z; the facing direction is (-sin yaw, -cos yaw)).
export function getSpawnYaw(point, segments, radius = PLAYER_RADIUS) {
  let bestYaw = 0
  let bestDistance = -1
  for (let i = 0; i < LOOK_AROUND_STEPS; i++) {
    const yaw = (i / LOOK_AROUND_STEPS) * Math.PI * 2
    const dirX = -Math.sin(yaw)
    const dirZ = -Math.cos(yaw)
    let distance = 0
    while (distance < LOOK_AHEAD) {
      const x = point.x + dirX * distance
      const z = point.z + dirZ * distance
      if (segments.some((s) => gapToSegment(x, z, s) < radius)) break
      distance += LOOK_STEP
    }
    // beat the best by a clear margin, so two equally good directions don't flip on rounding
    if (distance > bestDistance + 1e-6) {
      bestDistance = distance
      bestYaw = yaw
    }
  }
  // kept to -π…π, the range turning comes back in
  return Math.atan2(Math.sin(bestYaw), Math.cos(bestYaw))
}

// where to start a walkthrough: the middle of the selected room (else the first one), nudged clear of any furniture there
export function getSpawnPoint(rooms, selectedRoomId, segments) {
  const room = rooms.find((r) => r.id === selectedRoomId) ?? rooms[0]
  if (!room) return { x: 0, z: 0 }
  const center = roomLocalToHouse(room, 0, 0)
  return resolveCollisions(center, segments)
}
