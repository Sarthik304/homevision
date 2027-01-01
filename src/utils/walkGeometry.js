// Pure collision math for the first-person walkthrough (framework-free, unit-testable). Walls and
// furniture become 2D segments in "house" coordinates — the same x/z space rooms use before
// HouseViewer recenters the house on the grid — and the player is a circle that gets pushed out
// of any segment it overlaps, which also makes it slide along walls instead of sticking to them.
import { INTERIOR_WALL_THICKNESS, faceDepthAt, farFaceDepth, getRoomWallLayout, wallInwardSign } from './wallGeometry'
import { isPlannable } from './plannable'
import { DOOR_LEAF_THICKNESS, NO_HINGE, leafPlacement, ownedDoors } from './doorLeaf'
import { isDoorless } from '../constants/openings'
import { openingRange } from './wallPlan2d'
import { levelElevation, levelOf } from '../constants/levels'
import { allStairs, stairEdges } from './stairs'
import { blocksFloor } from './furnitureMount'
import { columnSize } from './structure'

export const PLAYER_RADIUS = 0.25 // meters, how close the player can get to a wall
export const EYE_HEIGHT = 1.6 // meters
export const WALK_SPEED = 2 // m/s
export const RUN_SPEED = 4 // m/s
export const STEP_UP = 0.3 // metres: a piece of furniture this low (or lower, than your feet) is stepped onto, not walked into
const EPS = 0.001
const USUAL_THICKNESS = INTERIOR_WALL_THICKNESS * 2 // metres: the usual outside wall, which a doorway is made to be walked through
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

// the point `s` along a wall (laid out as described at wallSegments) in house coordinates
function pointOnWall(room, position, rotationY, length, s) {
  const a = rotY(s - length / 2, 0, rotationY)
  return roomLocalToHouse(room, position[0] + a.x, position[2] + a.z)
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
  // The wall is a segment with a rounded end as wide as the wall is thick, so a thick wall would pinch the doorway beside it.
  // Past the usual thickness the ends at a doorway are pulled back by the extra, so a doorway is as easy to walk through as ever.
  const pullBack = Math.max(0, (thickness - USUAL_THICKNESS) / 2)
  const atDoor = (at) => doors.some((d) => {
    const w = Math.min(d.width, length)
    const start = Math.max(0, d.offset * length - w / 2)
    return Math.abs(at - start) < EPS || Math.abs(at - Math.min(length, start + w)) < EPS
  })
  return (built ? overlapOf(solid, built) : solid).map(([wallFrom, wallTo]) => {
    const pull = Math.min(pullBack, Math.max(0, (wallTo - wallFrom) / 2))
    const from = pullBack > 0 && atDoor(wallFrom) ? wallFrom + pull : wallFrom
    const to = pullBack > 0 && atDoor(wallTo) ? wallTo - pull : wallTo
    const start = pointOnWall(room, position, rotationY, length, from)
    const end = pointOnWall(room, position, rotationY, length, to)
    return { ax: start.x, az: start.z, bx: end.x, bz: end.z, r: thickness / 2 }
  })
}

// A door's leaf standing open, as the segment from its hinge to its tip: hung as `hinge` says (see leafPlacement), square to
// the wall and out to the wall's side `side` (+1 or -1 along its own z), `depth` from the wall's middle.
function leafSegment(room, position, rotationY, length, depth, side, door, hinge = NO_HINGE) {
  const [start, end] = openingRange(length, door)
  const { edge, reach } = leafPlacement(start, end, hinge)
  const out = rotY(0, side, rotationY)
  const along = rotY(edge - length / 2, 0, rotationY)
  const hingeX = position[0] + along.x + out.x * depth
  const hingeZ = position[2] + along.z + out.z * depth
  const at = roomLocalToHouse(room, hingeX, hingeZ)
  const tip = roomLocalToHouse(room, hingeX + out.x * reach, hingeZ + out.z * reach)
  return { ax: at.x, az: at.z, bx: tip.x, bz: tip.z, r: DOOR_LEAF_THICKNESS / 2 }
}

// A door shut: the leaf across its doorway, along the wall's middle line from one side of the opening to the other.
function shutSegment(room, position, rotationY, length, door) {
  const [start, end] = openingRange(length, door)
  const from = pointOnWall(room, position, rotationY, length, start)
  const to = pointOnWall(room, position, rotationY, length, end)
  return { ax: from.x, az: from.z, bx: to.x, bz: to.z, r: DOOR_LEAF_THICKNESS / 2 }
}

// the middle of a doorway on its wall's middle line, in house coordinates, and how wide the opening is
function doorwayMiddle(room, position, rotationY, length, door) {
  const [start, end] = openingRange(length, door)
  const house = pointOnWall(room, position, rotationY, length, (start + end) / 2)
  return { x: house.x, z: house.z, width: end - start }
}

// ---- where a door's leaf is hinged
// A door is hinged at the start of its opening and stands open square to the wall. Where that end is right up against
// the wall it meets (a doorway at the very end of a wall, in a corner) the open leaf would stand inside that wall, or
// flat against it with no gap. So the hinge is moved in from that end, as far as it takes for the open leaf to rest
// against the wall with a little room to spare — as a real door opens flat against the wall beside it. A door that
// would need to go in further than that is hinged at its other end instead, if that is clear.
const HINGE_SAMPLES = 16
const CLEAR_ENOUGH = 0.01 // metres: an open leaf has to stand at least this far clear of every wall
const INSET_STEP = 0.01
const INSET_MAX = 0.2 // metres: the most the hinge is moved in from the end of the opening (the wall it meets is under 0.6 thick)

// the leaf's segment for each hinge, for every door of the floor `level`: { door, leaf(hinge), wall: the unit direction of its wall }
function leafSites(rooms, level) {
  const sites = []
  rooms.forEach((room) => {
    if (levelOf(room) !== level) return
    const walls = room.walls ?? DEFAULT_WALLS
    const { defs } = getRoomWallLayout(room, rooms)
    const turn = -((room.rotation ?? 0) * Math.PI) / 180
    defs
      .filter((def) => walls[def.key])
      .forEach((def) => {
        ownedDoors(room, rooms)
          .filter((d) => d.wall === def.key && !isDoorless(d)) // (a doorway with no door has no leaf to bump into or to open)
          .forEach((door) => {
            // a door set to open the other way hangs on the far face of the wall and swings out of the room
            const home = wallInwardSign(def.position, def.rotation[1])
            const side = door.flip ? -home : home
            const [start, end] = openingRange(def.length, door)
            const middle = (start + end) / 2
            const depth = door.flip ? farFaceDepth(def, middle) : faceDepthAt(def.layers, middle, side) // (less where a neighbour shares the wall)
            const direction = rotY(1, 0, def.rotation[1])
            const house = rotY(direction.x, direction.z, turn)
            sites.push({
              door,
              level,
              wall: house,
              spot: doorwayMiddle(room, def.position, def.rotation[1], def.length, door),
              leaf: (hinge) => leafSegment(room, def.position, def.rotation[1], def.length, depth, side, door, hinge),
              shut: () => shutSegment(room, def.position, def.rotation[1], def.length, door),
            })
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
      const direction = rotY(1, 0, rotationY)
      const house = rotY(direction.x, direction.z, turn)
      // a door in a wall inside the room swings to the wall's left-hand side as drawn, where the plan puts the door
      ;(wall.doors ?? []).forEach((door) =>
        sites.push({
          door,
          level,
          wall: house,
          spot: doorwayMiddle(room, position, rotationY, length, door),
          leaf: (hinge) => leafSegment(room, position, rotationY, length, thickness / 2, door.flip ? -1 : 1, door, hinge),
          shut: () => shutSegment(room, position, rotationY, length, door),
        })
      )
    })
  })
  return sites
}

// how far an open leaf reaches into any wall it is not part of, in metres (negative: the gap it keeps clear of them);
// the walls on the leaf's own line — the one the door is in, and a neighbour's along it — are not counted
function leafOverlap(leaf, walls, wallDirection) {
  let worst = -Infinity
  for (let k = 1; k <= HINGE_SAMPLES; k++) {
    const t = k / HINGE_SAMPLES
    const x = leaf.ax + (leaf.bx - leaf.ax) * t
    const z = leaf.az + (leaf.bz - leaf.az) * t
    for (const wall of walls) {
      const dx = wall.bx - wall.ax
      const dz = wall.bz - wall.az
      const long = Math.hypot(dx, dz) || 1
      const parallel = Math.abs((dx / long) * wallDirection.z - (dz / long) * wallDirection.x) < 0.02
      const offLine = Math.abs(((leaf.ax - wall.ax) * dz - (leaf.az - wall.az) * dx) / long)
      if (parallel && offLine < 0.35) continue
      worst = Math.max(worst, leaf.r - gapToSegment(x, z, wall))
    }
  }
  return worst
}

// the smallest `inset` at this end for which the open leaf stands clear, or null when no inset up to INSET_MAX does
function clearInset(leafAt, end, walls, wallDirection) {
  for (let inset = 0; inset <= INSET_MAX + 1e-9; inset += INSET_STEP) {
    if (leafOverlap(leafAt({ end, inset }), walls, wallDirection) <= -CLEAR_ENOUGH) return Math.round(inset * 1000) / 1000
  }
  return null
}

const hingeCache = new WeakMap() // rooms -> { doorId -> hinge }

// How each door of the house that needs it is hung (see leafPlacement), as { doorId: { end, inset } }; a door not listed
// hangs as usual. Worked out once for each version of the rooms.
export function doorHinges(rooms) {
  const known = hingeCache.get(rooms)
  if (known) return known
  const hinges = {}
  const levels = [...new Set(rooms.map(levelOf))]
  levels.forEach((level) => {
    const walls = buildWalkSegments(rooms, level, { leaves: false, furniture: false })
    leafSites(rooms, level).forEach(({ door, wall, leaf }) => {
      const nearEnd = clearInset(leaf, false, walls, wall)
      if (nearEnd === 0) return // clear as it is
      if (nearEnd !== null) {
        hinges[door.id] = { end: false, inset: nearEnd }
        return
      }
      const farEnd = clearInset(leaf, true, walls, wall)
      if (farEnd !== null) hinges[door.id] = { end: true, inset: farEnd }
    })
  })
  hingeCache.set(rooms, hinges)
  return hinges
}

const spotCache = new WeakMap() // rooms -> every doorway's middle

// Every doorway in the house, for finding the one you are standing at: [{ id, x, z, width, level, y }] — the middle of the
// opening in house coordinates, how wide it is, the floor it is on and how high that floor is above the ground floor.
export function doorSpots(rooms) {
  const known = spotCache.get(rooms)
  if (known) return known
  const levels = [...new Set(rooms.map(levelOf))]
  const spots = levels.flatMap((level) =>
    leafSites(rooms, level).map(({ door, spot }) => ({ id: door.id, x: spot.x, z: spot.z, width: spot.width, level, y: levelElevation(level) }))
  )
  spotCache.set(rooms, spots)
  return spots
}

// `doors` with their `hinge` set on the ones that are not hung as usual
export const withHinges = (doors, hinges) => doors.map((door) => (hinges[door.id] ? { ...door, hinge: hinges[door.id] } : door))

// a furniture item's 4 footprint corners in house coordinates, honoring its own rotation
export function furnitureCorners(room, item) {
  const cx = item.x + item.width / 2 - room.width / 2
  const cz = item.y + item.depth / 2 - room.height / 2
  const phi = -((item.rotation ?? 0) * Math.PI) / 180
  const hw = item.width / 2
  const hd = item.depth / 2
  return [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
  ].map(([lx, lz]) => {
    const p = rotY(lx, lz, phi)
    return roomLocalToHouse(room, cx + p.x, cz + p.z)
  })
}

// its 4 footprint edges (zero-thickness segments). `top`, when given, is how high the piece reaches (metres above the
// ground floor): someone whose feet are that high, or within a step of it, is standing on it, not walking into it.
function furnitureSegments(room, item, top) {
  const corners = furnitureCorners(room, item)
  return corners.map((from, i) => {
    const to = corners[(i + 1) % corners.length]
    const segment = { ax: from.x, az: from.z, bx: to.x, bz: to.z, r: 0 }
    return top === undefined ? segment : { ...segment, top }
  })
}

// how high a piece of furniture reaches above the ground floor (undefined for one with no height: it is always in the way)
export function furnitureTop(room, item) {
  return Number.isFinite(item.height) ? levelElevation(levelOf(room)) + item.height : undefined
}

// every solid thing you can bump into: boundary walls, interior walls (each minus its doors), furniture, and each door:
// its leaf standing open square to the wall, or across its doorway when shut. `openDoors` is the set of ids of the
// doors that are open (null: all are).
export function buildWalkSegments(rooms, level = null, { leaves = true, furniture = true, openDoors = null } = {}) {
  const segments = []
  rooms.forEach((room) => {
    if (level !== null && levelOf(room) !== level) return // only what is on the floor being walked
    const walls = room.walls ?? DEFAULT_WALLS
    const { defs, thicknessByKey, boundaryThickness } = getRoomWallLayout(room, rooms)
    const doors = room.doors ?? []

    defs
      .filter((def) => walls[def.key])
      .forEach((def) => {
        const onWall = doors.filter((d) => d.wall === def.key)
        // a wall that is thicker along some stretches than others (outside, then shared with a neighbour) is as solid as each stretch is thick
        const stretches = def.halves
          ? def.halves.map(({ s0, s1, half }) => ({ thickness: half * 2, built: [[Math.max(0, s0), Math.min(def.length, s1)]] }))
          : // a wall of a room that isn't planned with its neighbours is only there where it isn't shared away
            [{ thickness: thicknessByKey[def.key] ?? boundaryThickness, built: isPlannable(room) ? null : def.layers.map((l) => [Math.max(0, l.s0), Math.min(def.length, l.s1)]) }]
        stretches.forEach(({ thickness, built }) => segments.push(...wallSegments(room, def.position, def.rotation[1], def.length, thickness, onWall, built)))
      })

    ;(room.interiorWalls ?? []).forEach((wall) => {
      const dx = wall.x2 - wall.x1
      const dy = wall.y2 - wall.y1
      const length = Math.hypot(dx, dy)
      if (length < 0.01) return
      const position = [(wall.x1 + wall.x2) / 2 - room.width / 2, 0, (wall.y1 + wall.y2) / 2 - room.height / 2]
      segments.push(...wallSegments(room, position, Math.atan2(-dy, dx), length, wall.thickness ?? INTERIOR_WALL_THICKNESS, wall.doors ?? []))
    })

    if (furniture) {
      ;(room.furniture ?? []).forEach((item) => {
        if (blocksFloor(item.type)) segments.push(...furnitureSegments(room, item, furnitureTop(room, item))) // (you walk under a fan and past a curtain or an AC)
      })
      // a column stands from floor to ceiling, so it is always in the way (a round one is treated as the square round it: close enough to walk round)
      ;(room.columns ?? []).forEach((column) => {
        const side = columnSize(column)
        segments.push(...furnitureSegments(room, { x: column.x - side / 2, y: column.y - side / 2, width: side, depth: side, rotation: 0 }))
      })
    }
  })
  if (leaves) {
    const hinges = doorHinges(rooms)
    const floors = level === null ? [...new Set(rooms.map(levelOf))] : [level]
    floors.forEach((floor) =>
      leafSites(rooms, floor).forEach(({ door, leaf, shut }) => segments.push(!openDoors || openDoors.has(door.id) ? leaf(hinges[door.id]) : shut()))
    )
  }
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
export function buildLevelSegments(rooms, level, openDoors = null) {
  return [...buildWalkSegments(rooms, level, { openDoors }), ...buildStairSegments(rooms, level)]
}

// pushes a circle at `pos` out of every segment it overlaps; a few passes so being squeezed into a
// corner between two walls settles instead of jittering. With `feet` (the height of the walker's feet), a piece of furniture whose
// top is no higher than a step above them is not in the way: they are standing on it, or going over it.
export function resolveCollisions(pos, segments, radius = PLAYER_RADIUS, feet = null) {
  let { x, z } = pos
  for (let pass = 0; pass < 3; pass++) {
    let moved = false
    for (const s of segments) {
      if (feet !== null && s.top !== undefined && s.top <= feet + STEP_UP) continue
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
