// Pure 3D wall-layout math for rect, L-shaped, and freeform quadrilateral rooms, framework-free for unit testing.
import { getLEdges } from '../constants/lshape'
import { getQuadEdges, quadCornersOf } from '../constants/quad'
import { getWallPlan } from './wallPlan'
import { roomVectorToHouse, roomWallEdges, sharedStretches } from './sharedWalls'
import { MAX_WALL_THICKNESS, MIN_WALL_THICKNESS, OUTER_WALL_THICKNESS, PARTITION_THICKNESS, outerThickness } from './wallThickness'

// India standard brick-wall thicknesses: a 9" (230mm) external/load-bearing wall, a 4.5" (115mm)
// internal partition wall — see IS 1905/SP 7 (National Building Code). They can be changed for the whole plan
// (the sidebar's Walls card), for one room (its outside and shared walls, in the 3D view's wall popup or the
// sidebar) or for one partition wall — see wallThickness.js.
export const WALL_THICKNESS = OUTER_WALL_THICKNESS
export const INTERIOR_WALL_THICKNESS = PARTITION_THICKNESS
export { MIN_WALL_THICKNESS, MAX_WALL_THICKNESS }
const EPS = 0.001

// {length, position, rotation, trimStart, trimEnd} for a rectangular room's 4 boundary walls.
// `thickness` is either one number shared by all 4 walls, or a {top,bottom,left,right} map — the
// latter is how Room3D halves a wall's thickness on just the side(s) it shares flush with a
// neighboring room, so the pair reads as one shared wall instead of two full walls stacked
// back to back. Each wall's own thickness only sets its own inset; left/right are trimmed by
// top/bottom's thickness (whichever they actually abut), not their own.
export function getRectWallDefs(width, height, thickness = WALL_THICKNESS) {
  const t = typeof thickness === 'number' ? { top: thickness, bottom: thickness, left: thickness, right: thickness } : thickness
  return [
    { key: 'bottom', length: width, position: [0, 0, height / 2 - t.bottom / 2], rotation: [0, 0, 0], trimStart: 0, trimEnd: 0 },
    { key: 'top', length: width, position: [0, 0, -height / 2 + t.top / 2], rotation: [0, 0, 0], trimStart: 0, trimEnd: 0 },
    { key: 'left', length: height, position: [-width / 2 + t.left / 2, 0, 0], rotation: [0, -Math.PI / 2, 0], trimStart: t.top, trimEnd: t.bottom },
    { key: 'right', length: height, position: [width / 2 - t.right / 2, 0, 0], rotation: [0, -Math.PI / 2, 0], trimStart: t.top, trimEnd: t.bottom },
  ]
}

// same wall-def shape as getRectWallDefs, derived from an L-shaped room's 6 edges
export function getLWallDefs(width, height, notchWidth, notchHeight, thickness = WALL_THICKNESS) {
  const inset = thickness / 2
  return getLEdges(width, height, notchWidth, notchHeight).map(({ key, from, to }) => {
    const dx = to.x - from.x
    const dy = to.y - from.y
    const length = Math.hypot(dx, dy)
    const nx = -dy / length
    const ny = dx / length
    const midX = (from.x + to.x) / 2 + nx * inset
    const midY = (from.y + to.y) / 2 + ny * inset
    const isVertical = Math.abs(dx) < EPS
    // notchV skips end-trim at the L's one reflex corner (notchH is already full-length there)
    return {
      key,
      length,
      position: [midX - width / 2, 0, midY - height / 2],
      rotation: [0, Math.atan2(-dy, dx), 0],
      trimStart: isVertical ? thickness : 0,
      trimEnd: isVertical && key !== 'notchV' ? thickness : 0,
    }
  })
}

// which local-Z side of a wall (already positioned/rotated relative to the room's own center) faces
// into the room — used to mount wall-hung items (pictures) on the room-facing surface for any wall
// shape and its own rotation convention, without hardcoding a sign per wall key
export function wallInwardSign(position, rotationY) {
  const [px, , pz] = position
  const sin = Math.sin(rotationY)
  const cos = Math.cos(rotationY)
  const distSq = (s) => (px + s * sin) ** 2 + (pz + s * cos) ** 2
  return distSq(1) <= distSq(-1) ? 1 : -1
}

// How far a wall's room-facing face stops short of its outer face at a corner where two walls meet in a mitre
// (each cut along the line that bisects the corner, so they meet exactly, with nothing sticking out or missing):
// `turn` is how far the walls swing there (0 for a straight run, a quarter turn for a square corner, negative
// where the room's corner points inward). A wall's ends are kept from eating more than 45% of it each.
const MITRE_LIMIT = Math.PI - 0.35 // beyond this a corner is so sharp that a mitre would be longer than the walls
export function mitreInset(turn, thickness, length) {
  const t = Math.max(-MITRE_LIMIT, Math.min(MITRE_LIMIT, turn))
  return Math.min(thickness * Math.tan(t / 2), length * 0.45)
}

// Where a wall's room-facing face ends at a corner, as how far it stops short of the outer face: the walls
// meet where their room-facing faces cross, so it depends on the thickness of this wall (`mine`) and of the
// wall it meets (`theirs`), which is less than a whole wall where that one is shared with a neighbour. With
// equal thicknesses it is `mitreInset`. A run that hardly turns just butts square.
export function cornerCut(turn, mine, theirs, length) {
  const t = Math.max(-MITRE_LIMIT, Math.min(MITRE_LIMIT, turn))
  if (Math.abs(Math.sin(t)) < 0.03) return 0
  const cut = (theirs - mine * Math.cos(t)) / Math.sin(t)
  return Math.max(-4 * Math.max(mine, theirs), Math.min(length * 0.45, cut))
}

// same wall-def shape as getRectWallDefs, derived from a quad's 4 corners. Not trimmed (a fixed trim only suits
// 90° corners); instead each wall carries `turn: [start, end]`, how far the walls swing at each of its corners, and
// `slant: [start, end]`, how far its room-facing face stops short of its outer face there, so neighbouring walls
// meet in a mitre whatever the angle.
export function getQuadWallDefs(corners, width, height, thickness = WALL_THICKNESS) {
  const inset = thickness / 2
  const edges = getQuadEdges(corners).map((edge) => {
    const dx = edge.to.x - edge.from.x
    const dy = edge.to.y - edge.from.y
    const length = Math.hypot(dx, dy)
    return { ...edge, dx, dy, length }
  })
  // the swing from one edge to the next, or none where either has collapsed to a point
  const swing = (a, b) => (a.length < EPS || b.length < EPS ? 0 : Math.atan2(a.dx * b.dy - a.dy * b.dx, a.dx * b.dx + a.dy * b.dy))
  return edges
    .map((edge, i) => {
      const { dx, dy, length } = edge
      if (length < EPS) return null
      const before = edges[(i + edges.length - 1) % edges.length]
      const after = edges[(i + 1) % edges.length]
      const nx = -dy / length
      const ny = dx / length
      const midX = (edge.from.x + edge.to.x) / 2 + nx * inset
      const midY = (edge.from.y + edge.to.y) / 2 + ny * inset
      return {
        key: edge.key,
        length,
        position: [midX - width / 2, 0, midY - height / 2],
        rotation: [0, Math.atan2(-dy, dx), 0],
        trimStart: 0,
        trimEnd: 0,
        turn: [swing(before, edge), swing(edge, after)],
        slant: [mitreInset(swing(before, edge), thickness, length), mitreInset(swing(edge, after), thickness, length)],
      }
    })
    .filter(Boolean)
}

// the stretch of a wall's layer along its room-facing face (where skirting runs and pictures hang): a mitred
// layer's is shorter than its outer face; `i0`/`i1` are where the room-facing face starts and ends
export const faceStretch = (layer) => [layer.i0 ?? layer.s0, layer.i1 ?? layer.s1]

// the room-facing face of a piece [x0, x1] cut from a layer along the wall (between doors and windows): a piece
// that reaches an end of the layer takes that end's mitre, and a piece too short for it narrows to a point
export function pieceFace(layer, x0, x1, wallLength) {
  const [i0, i1] = faceStretch(layer)
  const a = Math.abs(x0 - Math.max(0, layer.s0)) < EPS ? x0 + (i0 - layer.s0) : x0 // (a piece is never cut from beyond the wall's own ends)
  const b = Math.abs(x1 - Math.min(wallLength, layer.s1)) < EPS ? x1 - (layer.s1 - i1) : x1
  const lo = Math.min(a, x1)
  const hi = Math.max(b, x0)
  return lo > hi ? [(lo + hi) / 2, (lo + hi) / 2] : [lo, hi]
}

// how a wall is shared with its neighbours: the stretches along it that a neighbouring room's wall shares, and which
// side of the wall (+1 / -1 along its own z) faces into the room
function sharingOf(room, rooms, edges, def) {
  const edge = edges.find((e) => e.key === def.key)
  if (!edge) return { shared: [], inwardSign: 1 }
  const phi = def.rotation[1]
  const heading = roomVectorToHouse(room, Math.cos(phi), -Math.sin(phi)) // the way the wall's own length runs on the plan
  const across = roomVectorToHouse(room, Math.sin(phi), Math.cos(phi)) // and its own z
  const forward = (edge.b.x - edge.a.x) * heading.x + (edge.b.y - edge.a.y) * heading.y >= 0
  const [a, b] = forward ? [edge.a, edge.b] : [edge.b, edge.a]
  return {
    shared: sharedStretches(room, rooms, { a, b, inward: edge.normal }),
    inwardSign: across.x * edge.normal.x + across.y * edge.normal.y >= 0 ? 1 : -1,
  }
}

// how thick a wall of a room is, in the middle of it (a wall can be thicker in some places than others)
export function boundaryWallThickness(room, rooms, key) {
  const def = getRoomWallLayout(room, rooms).defs.find((d) => d.key === key)
  return def ? halfAt(def, def.length / 2) * 2 : outerThickness(room)
}

// A wall's slabs: its stretch along the wall and across it, with the mitre at each end if it has one. Where a
// neighbour shares the wall it is cut back: to nothing against a plain room (whose wall covers both sides), to
// the half on this room's side against a room built the same way (marked `roomFacing`, since its face is nearer
// the wall's middle than the rest). Each piece keeps the mitre only at the end of the wall it reaches, cut to
// meet the next wall as thick as it really is there (`meeting`: how far its room-facing face is from the outline
// at the start and at the end). (Mitres only come with four-sided rooms, whose room-facing side is always +z.)
function layersOf(def, thickness, { shared, inwardSign }, meeting) {
  const start = def.trimStart
  const end = def.length - def.trimEnd
  const pieces = []
  let cursor = start
  shared.forEach(({ s0, s1, planned }) => {
    const from = Math.max(start, s0)
    const to = Math.min(end, s1)
    if (to - from < EPS) return
    if (from - cursor > EPS) pieces.push({ s0: cursor, s1: from, whole: true })
    if (!planned) pieces.push({ s0: from, s1: to, whole: false })
    cursor = Math.max(cursor, to)
  })
  if (end - cursor > EPS) pieces.push({ s0: cursor, s1: end, whole: true })
  return pieces.map(({ s0, s1, whole }) => {
    const layer = { s0, s1, d0: -thickness / 2, d1: thickness / 2 }
    if (!whole) {
      if (inwardSign > 0) layer.d1 = 0
      else layer.d0 = 0
      layer.roomFacing = true
    }
    if (!def.turn) return layer
    const mine = whole ? thickness : thickness / 2
    return {
      ...layer,
      i0: s0 + (Math.abs(s0 - start) < EPS ? cornerCut(def.turn[0], mine, meeting.start, def.length) : 0),
      i1: s1 - (Math.abs(s1 - end) < EPS ? cornerCut(def.turn[1], mine, meeting.end, def.length) : 0),
    }
  })
}

// how far the room-facing surface is from a wall's centre line at `s` along it: half the wall where a layer covers it
// whole, less where it is shared and only this room's half is built, and 0 where nothing of this room's is built
// (a neighbour's wall is there, with its face in the middle)
export function faceDepthAt(layers, s, sign) {
  const layer = layers.find((l) => s >= l.s0 - EPS && s <= l.s1 + EPS)
  return layer ? (sign > 0 ? layer.d1 : -layer.d0) : 0
}

// The stretches of a wall that face a room on one side (`sign`, +1 or -1 along the wall's own z), each with how far its surface is
// from the centre line: [{ extent: [from, to], depth }] (a box wholly on the far side faces nothing). A box faces the room where no deeper box lies alongside it, so a wall that is
// thicker along some stretches than others (outside, then shared with a neighbour) has a facing stretch at each depth.
export function facingStretches(layers, sign) {
  const reach = (l) => (sign > 0 ? l.d1 : -l.d0)
  return layers.filter((layer) => reach(layer) > EPS).flatMap((layer) => {
    let free = [[layer.s0, layer.s1]]
    layers
      .filter((other) => other !== layer && reach(other) > reach(layer) + EPS)
      .forEach((deeper) => {
        free = free.flatMap(([from, to]) => {
          if (deeper.s1 <= from + EPS || deeper.s0 >= to - EPS) return [[from, to]]
          return [[from, Math.min(to, deeper.s0)], [Math.max(from, deeper.s1), to]].filter(([a, b]) => b - a > EPS)
        })
      })
    return free.map((extent) => ({ extent, depth: reach(layer) }))
  })
}

// The walls a room draws, from its wall definitions: the ones switched on that have masonry of their own, or carry
// something hung on them (a door, a window or a picture). A wall a neighbour builds for both rooms has no masonry of its
// own here, but what hangs on it is still this room's to draw.
export function wallsToDraw(defs, enabled, { doors = [], windows = [], pictures = [] }) {
  const carries = (key) => [...doors, ...windows, ...pictures].some((item) => item.wall === key)
  return defs.filter((def) => enabled[def.key] && (def.layers.length > 0 || carries(def.key)))
}

// how far the face on the far side of a wall (away from the room) is from its centre line at `s` along it: half the
// wall, and where a neighbour's wall shares it, that neighbour's half as well (its face is the wall's far face)
export function farFaceDepth(def, s) {
  const stretch = (def.shared ?? []).find((st) => s >= st.s0 - EPS && s <= st.s1 + EPS)
  return halfAt(def, s) + (stretch ? stretch.thickness / 2 : 0)
}

// half of how thick a wall is at `s` along it: the room-facing surface's distance from the centre line (a wall that is thicker
// along some stretches than others lists them in `halves`; any other has the one, `pictureDepth`)
export function halfAt(def, s) {
  const stretch = (def.halves ?? []).find((st) => s >= st.s0 - EPS && s <= st.s1 + EPS)
  return stretch ? stretch.half : def.pictureDepth
}

// A room's boundary walls, as Room3D builds them and the first-person walkthrough collides with them
// (one source, so what you see is what blocks you). Every wall carries `layers`: the boxes it is made
// of, as stretches along the wall and depths across it, around its centre line.
//   - Plain and L-shaped rooms that aren't rotated are planned together with their neighbours (see
//     wallPlan.js): shared walls are built once between the rooms, partly shared walls are right
//     along their whole length, and corners close cleanly.
//   - Rotated and four-sided rooms keep one slab per wall, set just inside the room's edge, as before; a
//     four-sided room's slabs are cut to meet in mitres (`i0`/`i1` on the layer: where its room-facing face runs).
//     Where such a wall lies flush against a neighbour's it is shared, not doubled (see sharedWalls.js): the
//     wall then has fewer layers, or none, along that stretch.
// `thicknessByKey` is each wall's full thickness (what the walkthrough treats as solid).
export function getRoomWallLayout(room, rooms) {
  const boundaryThickness = outerThickness(room)
  const planned = getWallPlan(rooms.some((r) => r.id === room.id) ? rooms : [...rooms, room]).get(room.id)
  if (planned) {
    return { defs: planned, thicknessByKey: Object.fromEntries(planned.map((d) => [d.key, boundaryThickness])), boundaryThickness }
  }

  const { width, height } = room
  const defs =
    room.shape === 'L'
      ? getLWallDefs(width, height, room.notchWidth, room.notchHeight, boundaryThickness)
      : room.shape === 'quad'
        ? getQuadWallDefs(quadCornersOf(room), width, height, boundaryThickness)
        : getRectWallDefs(width, height, boundaryThickness)
  const edges = roomWallEdges(room)
  const sharing = Object.fromEntries(defs.map((def) => [def.key, sharingOf(room, rooms, edges, def)]))
  // how far a wall's room-facing face is from the outline at one of its ends, where the next wall meets it: a whole
  // thickness, or less where a neighbour shares the wall right up to that corner (half of it against a room built the
  // same way, and against a plain room half of the thickness of its own walls, which stand on the line)
  const faceAtCorner = (key, atEnd) => {
    const def = defs.find((d) => d.key === key)
    if (!def) return boundaryThickness
    const corner = atEnd ? def.length : 0
    const stretch = sharing[key].shared.find((s) => (atEnd ? s.s1 >= corner - EPS && s.s0 < corner - EPS : s.s0 <= corner + EPS && s.s1 > corner + EPS))
    if (!stretch) return boundaryThickness
    return stretch.planned ? stretch.thickness / 2 : boundaryThickness / 2
  }
  // a rotated rectangle's side walls stop short of the corner by as much as the top and bottom walls reach into it
  const trimmed = (def) => {
    if (room.shape === 'L' || room.shape === 'quad' || (def.key !== 'left' && def.key !== 'right')) return def
    const atEnd = def.key === 'right'
    return { ...def, trimStart: faceAtCorner('top', atEnd), trimEnd: faceAtCorner('bottom', atEnd) }
  }
  const ring = ['top', 'right', 'bottom', 'left'] // four-sided rooms: each wall ends where the next begins
  const meetingOf = (def) => {
    const at = ring.indexOf(def.key)
    return at < 0 ? { start: boundaryThickness, end: boundaryThickness } : { start: faceAtCorner(ring[(at + 3) % 4], true), end: faceAtCorner(ring[(at + 1) % 4], false) }
  }
  return {
    defs: defs.map(trimmed).map((def) => ({
      ...def,
      layers: layersOf(def, boundaryThickness, sharing[def.key], meetingOf(def)),
      pictureDepth: boundaryThickness / 2,
      shared: sharing[def.key].shared,
    })),
    thicknessByKey: {},
    boundaryThickness,
  }
}
