// Draws the walls of a whole house as one clean piece of masonry. Each wall is a strip centred on the
// line between a room and what's beyond it (or the outdoors) — as an architect draws it — and the
// strips of all the rooms are cut into boxes that touch but never overlap, so two rooms side by side
// share one wall (half built by each, in each room's own colour), a wall that is only partly shared
// is thick where it is shared and thick where it isn't, and corners and T-junctions close up with no
// notch, no stub and no two surfaces fighting over the same pixels.
//
// How: every room edge becomes a strip, widened by half a wall on each side and capped half a wall
// past each end. The strips' edges slice the floor plan into small cells; each cell inside a strip is
// handed to exactly one wall (preferring the room it sits inside, then horizontal over vertical walls,
// so corners are won by the same wall every time). A wall's cells are then glued back into as few
// boxes as possible. Works for plain and L-shaped rooms that aren't rotated; other rooms keep the
// simple one-slab-per-wall layout (see getRoomWallLayout).
import { getLEdges } from '../constants/lshape'
import { levelOf, roomsOnLevel } from '../constants/levels'
import { isPlannable } from './plannable'
import { indoorsOf, innerStretches } from './wallKinds'
import { OUTER_WALL_THICKNESS, outerThickness, sharedThickness } from './wallThickness'

export { isPlannable }
export const DEFAULT_WALL_THICKNESS = OUTER_WALL_THICKNESS // matches wallGeometry's WALL_THICKNESS
const EPS = 1e-6
const DEFAULT_WALLS = { top: true, bottom: true, left: true, right: true }

// Cuts each box of a wall at its centre line and says which parts face the outdoors, so the outside of
// a wall can be a different colour from the inside. `insideSign` is the side (+1 / -1 along the wall's
// local z) that faces into the room; boxes already wholly on one side are left whole.
export function splitByFace(layers, insideSign) {
  const out = []
  layers.forEach((layer) => {
    // depths measured toward the room, so "inside" is always positive
    const from = insideSign > 0 ? layer.d0 : -layer.d1
    const to = insideSign > 0 ? layer.d1 : -layer.d0
    // a mitred layer's two ends slant, so where it is cut its stretch along the wall is worked out for that depth
    const stretchAt = (d) => {
      if (layer.i0 === undefined) return [layer.s0, layer.s1]
      const t = (d - layer.d0) / (layer.d1 - layer.d0)
      return [layer.s0 + (layer.i0 - layer.s0) * t, layer.s1 + (layer.i1 - layer.s1) * t]
    }
    if (to <= EPS) out.push({ ...layer, outside: true })
    else if (from >= -EPS) out.push({ ...layer, outside: false })
    else {
      const cut = (a, b, outside) => {
        const [s0, s1] = stretchAt(a)
        const [i0, i1] = stretchAt(b)
        return { ...layer, s0, s1, ...(layer.i0 === undefined ? {} : { i0, i1 }), d0: a, d1: b, outside }
      }
      out.push(cut(layer.d0, 0, insideSign > 0), cut(0, layer.d1, insideSign < 0))
    }
  })
  return out
}

// the stretches of a wall (along it from S, in metres) and how thick each is: the inner stretches, with a neighbouring room beside
// them (see wallKinds.js), are as thick as the room's shared walls, the rest as its outside walls. [{ s0, s1, half }], half being half the thickness.
// A room whose walls are all one thickness (every plan that never set the inner walls apart) has a single stretch.
function wallStretches(room, rooms, edge, length, indoors) {
  const outer = outerThickness(room) / 2
  const shared = sharedThickness(room) / 2
  if (Math.abs(shared - outer) < EPS) return [{ s0: 0, s1: length, half: outer }]
  const stretches = []
  let cursor = 0
  const add = (s0, s1, half) => {
    if (s1 - s0 < EPS) return
    const last = stretches[stretches.length - 1]
    if (last && last.half === half) last.s1 = s1
    else stretches.push({ s0, s1, half })
  }
  innerStretches(room, rooms, { a: edge.S, b: edge.E, inward: edge.n }, indoors).forEach(([s0, s1]) => {
    add(cursor, s0, outer)
    add(s0, s1, shared)
    cursor = s1
  })
  add(cursor, length, outer)
  return stretches
}

// a plannable room's walls as straight edges in house coordinates: from S to E (the direction its
// doors and windows are measured in) with the unit normal n pointing into the room
function roomOutline(room, rooms, indoors) {
  const { x, y, width: w, height: h } = room
  const enabled = room.walls ?? DEFAULT_WALLS
  let edges
  if (room.shape === 'L') {
    edges = getLEdges(w, h, room.notchWidth, room.notchHeight).map(({ key, from, to }) => {
      const dx = to.x - from.x
      const dy = to.y - from.y
      const length = Math.hypot(dx, dy)
      return { key, S: { x: x + from.x, y: y + from.y }, E: { x: x + to.x, y: y + to.y }, n: { x: -dy / length, y: dx / length } }
    })
  } else {
    edges = [
      { key: 'top', S: { x, y }, E: { x: x + w, y }, n: { x: 0, y: 1 } },
      { key: 'right', S: { x: x + w, y }, E: { x: x + w, y: y + h }, n: { x: -1, y: 0 } },
      { key: 'bottom', S: { x, y: y + h }, E: { x: x + w, y: y + h }, n: { x: 0, y: -1 } },
      { key: 'left', S: { x, y }, E: { x, y: y + h }, n: { x: 1, y: 0 } },
    ]
  }
  return {
    room,
    contains: (px, py) => {
      if (px < x || px > x + w || py < y || py > y + h) return false
      return !(room.shape === 'L' && px > x + w - room.notchWidth && py < y + room.notchHeight)
    },
    edges: withStrips(
      edges
        .filter((e) => enabled[e.key])
        .map((e) => {
          const length = Math.hypot(e.E.x - e.S.x, e.E.y - e.S.y)
          const u = { x: (e.E.x - e.S.x) / length, y: (e.E.y - e.S.y) / length }
          return { ...e, length, u, horizontal: Math.abs(u.y) < EPS, stretches: wallStretches(room, rooms, e, length, indoors) }
        })
    ),
  }
}

const samePoint = (p, q) => Math.abs(p.x - q.x) < EPS && Math.abs(p.y - q.y) < EPS

// Gives each wall of a room the rectangles it takes up, a strip for each stretch: the wall widened by half its thickness each
// side. A wall's two ends are capped to close the corner it makes with the room's next wall: by half as thick as that wall, so
// where a thick outside wall meets a thin shared one it stops at the thin one's face (with one thickness all round, a half wall).
function withStrips(edges) {
  const halfAtCorner = (edge, point, own) => {
    const other = edges.find((o) => o !== edge && (samePoint(o.S, point) || samePoint(o.E, point)))
    if (!other) return own
    return samePoint(other.S, point) ? other.stretches[0].half : other.stretches[other.stretches.length - 1].half
  }
  return edges.map((edge) => {
    const { stretches } = edge
    const capS = halfAtCorner(edge, edge.S, stretches[0].half)
    const capE = halfAtCorner(edge, edge.E, stretches[stretches.length - 1].half)
    const strips = stretches.map((stretch, i) => stripOf(edge, stretch, i === 0 ? capS : 0, i === stretches.length - 1 ? capE : 0))
    return { ...edge, strips, caps: [capS, capE], half: Math.max(...stretches.map((t) => t.half)) }
  })
}

// the rectangle one stretch of a wall takes up; `capS` and `capE` are how far it reaches past the wall's start and end (0 for a
// stretch that does not reach them)
function stripOf({ S, E, u, horizontal, stretches }, { s0, s1, half }, capS, capE) {
  const axis = horizontal ? 'x' : 'y'
  let range
  if (stretches.length === 1) {
    const forward = u[axis] > 0
    range = [Math.min(S[axis], E[axis]) - (forward ? capS : capE), Math.max(S[axis], E[axis]) + (forward ? capE : capS)]
  } else {
    const ends = [S[axis] + u[axis] * (s0 - capS), S[axis] + u[axis] * (s1 + capE)]
    range = [Math.min(...ends), Math.max(...ends)]
  }
  return horizontal ? { x0: range[0], x1: range[1], y0: S.y - half, y1: S.y + half } : { x0: S.x - half, x1: S.x + half, y0: range[0], y1: range[1] }
}

// is rank list a ahead of b, comparing entry by entry
const isEarlier = (a, b) => {
  for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) return a[k] < b[k]
  return false
}

// index of the first grid line at or after `value` (grid is sorted)
function firstIndexAtLeast(grid, value) {
  let lo = 0
  let hi = grid.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (grid[mid] < value - EPS) lo = mid + 1
    else hi = mid
  }
  return lo
}

// sorted, with values closer together than EPS counted as one
function uniqueSorted(values) {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted.filter((v, i) => i === 0 || v - sorted[i - 1] > EPS)
}

// glues pieces {s0, s1, d0, d1} that touch end to end (same depth), then those that touch side to
// side (same length), into as few boxes as possible
function mergePieces(pieces) {
  const key = (a, b) => `${a.toFixed(5)}|${b.toFixed(5)}`
  const glue = (list, lo, hi, groupLo, groupHi) => {
    const groups = new Map()
    list.forEach((p) => {
      const k = key(p[groupLo], p[groupHi])
      if (!groups.has(k)) groups.set(k, [])
      groups.get(k).push(p)
    })
    const merged = []
    groups.forEach((group) => {
      group.sort((a, b) => a[lo] - b[lo])
      let current = { ...group[0] }
      for (let i = 1; i < group.length; i++) {
        if (group[i][lo] <= current[hi] + EPS) current[hi] = Math.max(current[hi], group[i][hi])
        else {
          merged.push(current)
          current = { ...group[i] }
        }
      }
      merged.push(current)
    })
    return merged
  }
  return glue(glue(pieces, 's0', 's1', 'd0', 'd1'), 'd0', 'd1', 's0', 's1')
}

// -> Map(roomId -> [{ key, length, position, rotation, layers, pictureDepth }]) for every plannable
// room: `position`/`rotation` place the wall's centre line like Room3D's wall groups expect (relative to
// the room's centre); `layers` are the boxes to build, as stretches `s0..s1` along the wall (0 = its start,
// may run past either end to close a corner) and depths `d0..d1` across it (0 = the centre line, local +z
// positive); `pictureDepth` is how far the room-facing surface is from the centre line (where the wall is thicker in some
// places, the most it is: `halves` then lists each stretch's own, [{ s0, s1, half }], see halfAt in wallGeometry.js).
export function buildWallPlan(rooms) {
  // each floor of a house is planned on its own: rooms on different levels are never neighbours
  const plan = new Map()
  new Set(rooms.map(levelOf)).forEach((level) => planLevel(roomsOnLevel(rooms, level)).forEach((defs, id) => plan.set(id, defs)))
  return plan
}

function planLevel(rooms) {
  const indoors = indoorsOf(rooms)
  const outlines = rooms.filter(isPlannable).map((room) => roomOutline(room, rooms, indoors))
  const edges = outlines.flatMap((outline, roomIndex) => outline.edges.map((edge, edgeIndex) => ({ ...edge, outline, roomIndex, edgeIndex })))

  const xs = []
  const ys = []
  edges.forEach(({ S, E, stretches, strips, caps }) => {
    // (a wall of one thickness all round: its centre line and a half to each side at both ends, as ever)
    new Set([...stretches.map((t) => t.half), ...caps]).forEach((half) => {
      ;[S.x, E.x].forEach((x) => xs.push(x - half, x, x + half))
      ;[S.y, E.y].forEach((y) => ys.push(y - half, y, y + half))
    })
    // where a wall changes thickness, so no cell is part one thickness and part the other
    if (stretches.length > 1) {
      strips.forEach((strip) => {
        xs.push(strip.x0, strip.x1)
        ys.push(strip.y0, strip.y1)
      })
    }
  })
  const gridX = uniqueSorted(xs)
  const gridY = uniqueSorted(ys)

  // only the cells inside some wall strip matter: gather each strip's cells (found by binary search on
  // the grid) instead of testing every cell against every wall — which would crawl on plans whose
  // rooms don't line up
  const candidates = new Map() // `${i}|${j}` -> { i, j, edges: [...] }
  edges.forEach((edge) => {
    edge.strips.forEach((strip) => {
      for (let i = firstIndexAtLeast(gridX, strip.x0); i < gridX.length - 1 && gridX[i + 1] <= strip.x1 + EPS; i++) {
        for (let j = firstIndexAtLeast(gridY, strip.y0); j < gridY.length - 1 && gridY[j + 1] <= strip.y1 + EPS; j++) {
          const id = `${i}|${j}`
          if (!candidates.has(id)) candidates.set(id, { i, j, edges: [] })
          if (!candidates.get(id).edges.includes(edge)) candidates.get(id).edges.push(edge)
        }
      }
    })
  })

  const pieces = new Map() // `${roomIndex}|${edgeIndex}` -> [{ s0, s1, d0, d1 }]
  candidates.forEach(({ i, j, edges: touching }) => {
    const cell = { x0: gridX[i], x1: gridX[i + 1], y0: gridY[j], y1: gridY[j + 1] }
    const cx = (cell.x0 + cell.x1) / 2
    const cy = (cell.y0 + cell.y1) / 2

    const insideIndex = outlines.findIndex((o) => o.contains(cx, cy))
    let owner = null
    let ownerRank = null
    for (const edge of touching) {
      // the room the cell is inside wins; then horizontal walls (they own corners); then draw order
      const rank = [edge.roomIndex === insideIndex ? 0 : 1, edge.horizontal ? 0 : 1, edge.roomIndex, edge.edgeIndex]
      if (!ownerRank || isEarlier(rank, ownerRank)) {
        owner = edge
        ownerRank = rank
      }
    }
    if (!owner) return

    // the cell in the owning wall's own terms: along it (s), and across it (d, +ve into the room)
    const { S, u, n } = owner
    const lz = { x: -u.y, y: u.x } // the wall group's local +z, as a house-plane direction
    const sign = lz.x * n.x + lz.y * n.y
    const corners = [
      [cell.x0, cell.y0],
      [cell.x1, cell.y0],
      [cell.x0, cell.y1],
      [cell.x1, cell.y1],
    ]
    const along = corners.map(([px, py]) => (px - S.x) * u.x + (py - S.y) * u.y)
    const across = corners.map(([px, py]) => ((px - S.x) * n.x + (py - S.y) * n.y) * sign)
    const piece = { s0: Math.min(...along), s1: Math.max(...along), d0: Math.min(...across), d1: Math.max(...across) }
    const id = `${owner.roomIndex}|${owner.edgeIndex}`
    if (!pieces.has(id)) pieces.set(id, [])
    pieces.get(id).push(piece)
  })

  const plan = new Map()
  outlines.forEach((outline, roomIndex) => {
    const { room } = outline
    const centerX = room.x + room.width / 2
    const centerY = room.y + room.height / 2
    const defs = []
    outline.edges.forEach((edge, edgeIndex) => {
      const found = pieces.get(`${roomIndex}|${edgeIndex}`)
      if (!found) return
      defs.push({
        key: edge.key,
        length: edge.length,
        position: [(edge.S.x + edge.E.x) / 2 - centerX, 0, (edge.S.y + edge.E.y) / 2 - centerY],
        rotation: [0, Math.atan2(-edge.u.y, edge.u.x), 0],
        layers: mergePieces(found),
        pictureDepth: edge.half,
        // a wall that is thicker along some stretches than others says how thick each is (half, from its centre line)
        ...(edge.stretches.length > 1 ? { halves: edge.stretches } : {}),
      })
    })
    plan.set(room.id, defs)
  })
  return plan
}

// the plan only depends on these, so edits that don't touch them (furniture, colours, pictures…)
// reuse the last plan instead of rebuilding it for every room on every frame
let lastRooms = null
let lastSignature = null
let lastPlan = null
export function getWallPlan(rooms) {
  if (rooms === lastRooms) return lastPlan // the same list as a moment ago (every room asks once per render)
  lastRooms = rooms
  const signature = JSON.stringify(
    rooms.map((r) => [r.id, r.x, r.y, r.width, r.height, r.shape, r.notchWidth, r.notchHeight, r.rotation, r.walls, r.wallThickness, r.innerWallThickness, r.level])
  )
  if (signature !== lastSignature) {
    lastPlan = buildWallPlan(rooms)
    lastSignature = signature
  }
  return lastPlan
}
