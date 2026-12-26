// What a room looks like to something that has to put furniture in it (utils/autoFurnish.js) or look at how it is arranged
// (utils/layoutSuggestions.js): where its walls really are, which patches of floor must stay clear for doors, which stretches of
// wall have a window in them, what is already standing in it. Everything is in the room's own metres (x right, y down, from its
// top-left corner), so a room that is turned on the plan is no different from one that is not, and framework-free for testing.
//
// Two shapes are understood: a rectangle and an L (a rectangle less a notch in its top-right corner). A four-sided room, whose walls
// run at any angle, is not: `roomSpace` gives null for it and nothing is offered. A piece's footprint is an upright box ("box":
// { x0, y0, x1, y1 }), the box round it as it stands turned.

import { DEFAULT_SILL, isDoorless } from '../constants/openings'
import { furnitureKind } from '../constants/furniture'
import { LEAF, WALKWAY, footprint } from './clearance'
import { blocksFloor, bottomOf, mountOf } from './furnitureMount'
import { isFigure, isOutside } from './furnitureOutside'
import { isPlannable } from './plannable'
import { stairSize } from './stairs'
import { openingRange } from './wallPlan2d'
import { outerThickness, sharedThickness } from './wallThickness'

export const DOOR_HEIGHT = 2.1 // metres: how tall a doorway is (what a wall piece must stay clear of)
const GAP = 0.01 // metres: left between a piece and the wall it stands against (skirting, and a hair for rounding)
const ZONE_MARGIN = 0.03 // metres: a door's patch is made this much bigger than clearance.js has it, so a piece kept clear of this is clear of that
const WINDOW_REACH = 0.5 // metres: how far in front of a window a tall piece must not stand (to open it, and to let the light in)
const FLOOR_WINDOW = 0.3 // metres: a window whose sill is lower than this is a door onto a balcony, and is kept as clear as a door
const OPEN_EDGE = 0.002 // metres: kept back from a side with no wall, so that rounding a position to a millimetre cannot put a piece over the edge
const OVERLAP = 0.005 // metres: pieces overlapping by less than this only touch
const BRUSH = 0.05 // metres: a piece that overlaps the strip in front of another by less than this is not counted as standing in it
const SLAB = 0.6 // metres: how deep (from the wall) the slab a wall piece must not be in is
const WALK_UP_TO = 1.2 // metres: a wall piece lower than this is in your way as you walk by

export const isRect = (room) => (room.shape ?? 'rect') === 'rect'
export const isL = (room) => room.shape === 'L'

// the walls of a rectangle or an L as straight lines in the room's own frame, clockwise from the top-left corner:
// { key, axis ('h' runs left-right, 'v' up-down), c (its y for 'h', its x for 'v'), lo, hi (where it starts and ends along it),
//   into (the unit step that goes into the room), dir (1 when a door's offset along it runs lo to hi, -1 for hi to lo) }
// An L's bottom and left walls count their doors from the other end (see utils/roomSplitMerge.js, which this agrees with).
export function roomEdges(room) {
  const { width: w, height: h } = room
  if (isL(room)) {
    const nw = Math.min(room.notchWidth ?? 0, w)
    const nh = Math.min(room.notchHeight ?? 0, h)
    const edge = (key, axis, c, lo, hi, into, dir) => ({ key, axis, c, lo, hi, into, dir })
    return [
      edge('top', 'h', 0, 0, w - nw, { x: 0, y: 1 }, 1),
      edge('notchV', 'v', w - nw, 0, nh, { x: -1, y: 0 }, 1),
      edge('notchH', 'h', nh, w - nw, w, { x: 0, y: 1 }, 1),
      edge('right', 'v', w, nh, h, { x: -1, y: 0 }, 1),
      edge('bottom', 'h', h, 0, w, { x: 0, y: -1 }, -1),
      edge('left', 'v', 0, 0, h, { x: 1, y: 0 }, -1),
    ].filter((e) => e.hi - e.lo > 0)
  }
  return [
    { key: 'top', axis: 'h', c: 0, lo: 0, hi: w, into: { x: 0, y: 1 }, dir: 1 },
    { key: 'right', axis: 'v', c: w, lo: 0, hi: h, into: { x: -1, y: 0 }, dir: 1 },
    { key: 'bottom', axis: 'h', c: h, lo: 0, hi: w, into: { x: 0, y: -1 }, dir: 1 },
    { key: 'left', axis: 'v', c: 0, lo: 0, hi: h, into: { x: 1, y: 0 }, dir: 1 },
  ]
}

// where an opening lies along its wall, as the two ends on the plan
export function spanOf(edge, opening) {
  const [from, to] = openingRange(edge.hi - edge.lo, opening)
  return edge.dir > 0 ? [edge.lo + from, edge.lo + to] : [edge.hi - to, edge.hi - from]
}

// the box a stretch `a`..`b` of a wall covers, going `depth` into the room
function slab(edge, a, b, depth, margin = 0) {
  const lo = a - margin
  const hi = b + margin
  const d = depth + margin
  if (edge.axis === 'h') {
    const far = edge.c + edge.into.y * d
    return { x0: lo, x1: hi, y0: Math.min(edge.c, far), y1: Math.max(edge.c, far) }
  }
  const far = edge.c + edge.into.x * d
  return { x0: Math.min(edge.c, far), x1: Math.max(edge.c, far), y0: lo, y1: hi }
}

// the upright box round a footprint ({ x, y, width, depth, rotation }), however it is turned
export function boxOf(item) {
  const corners = footprint(item)
  const xs = corners.map((p) => p.x)
  const ys = corners.map((p) => p.y)
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }
}

export const overlapBy = (a, b) => Math.min(Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0))
export const overlaps = (a, b, tol = OVERLAP) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > tol && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > tol

// what a piece is, as far as where it can stand goes: how it is mounted and how high it reaches
export function specOf(type, { width, depth, height }) {
  const kind = furnitureKind(type)
  const bottom = bottomOf(type, height)
  return { type, width, depth, height, mount: mountOf(type), bottom, top: bottom + height, floor: blocksFloor(type), walkBy: blocksFloor(type) || (mountOf(type) === 'wall' && bottom < WALK_UP_TO), figure: kind?.figure === true }
}

// whether two pieces occupy the same height (a fan hangs over a bed, an AC over a wardrobe: they do not touch)
const sharesHeight = (a, b) => a.bottom < b.top - OVERLAP && b.bottom < a.top - OVERLAP

// Whether a room can be furnished and what it looks like to that, or null when its shape is not one that is understood.
//   bounds     the floor a piece may stand on: inside the walls (a side with no wall goes right to the room's edge)
//   wallOn     whether that side has a wall
//   zones      the patches of floor in front of doors, that must stay clear: [{ rect, id, wall }]
//   windows    the stretch of floor in front of a window, kept clear of anything taller than its sill: [{ rect, sill, id, wall }]
//   openings   the doors and windows seen from the wall, as the slab they cut in it: [{ rect, bottom, top, kind, id, wall }], for what is fixed to the wall
//   blocks     what nothing can stand in: the notch of an L, stairs, partition walls
//   existing   what is in the room already: [{ id, type, box, bottom, top, floor, walkBy }]
export function roomSpace(room) {
  if (!room || !(isRect(room) || isL(room))) return null
  const width = room.width
  const height = room.height
  if (!(width > 0 && height > 0)) return null
  const thickness = Math.max(outerThickness(room), sharedThickness(room))
  const wallOn = (key) => room.walls?.[key] !== false
  const face = (key) => (wallOn(key) ? (isPlannable(room) ? thickness / 2 : thickness) + GAP : OPEN_EDGE)
  const bounds = { x0: face('left'), y0: face('top'), x1: width - face('right'), y1: height - face('bottom') }
  const edges = roomEdges(room)
  const edgeOf = (key) => edges.find((e) => e.key === key)

  const zones = []
  const windows = []
  const openings = []
  ;(room.doors ?? []).forEach((door) => {
    const edge = edgeOf(door.wall)
    if (!edge) return
    const [a, b] = spanOf(edge, door)
    const reach = Math.min(door.width, isDoorless(door) ? WALKWAY : LEAF)
    zones.push({ id: door.id, wall: edge.key, rect: slab(edge, a, b, reach, ZONE_MARGIN) })
    openings.push({ kind: 'door', id: door.id, wall: edge.key, rect: slab(edge, a, b, SLAB), bottom: 0, top: DOOR_HEIGHT })
  })
  ;(room.windows ?? []).forEach((win) => {
    const edge = edgeOf(win.wall)
    if (!edge) return
    const [a, b] = spanOf(edge, win)
    const sill = typeof win.sill === 'number' ? win.sill : DEFAULT_SILL
    const tall = typeof win.height === 'number' ? win.height : 1.2
    const reach = sill < FLOOR_WINDOW ? Math.min(win.width, WALKWAY) : WINDOW_REACH
    windows.push({ id: win.id, wall: edge.key, sill, rect: slab(edge, a, b, reach, ZONE_MARGIN) })
    openings.push({ kind: 'window', id: win.id, wall: edge.key, rect: slab(edge, a, b, SLAB), bottom: sill, top: sill + tall })
  })

  const blocks = []
  if (isL(room)) {
    const nw = Math.min(room.notchWidth ?? 0, width)
    const nh = Math.min(room.notchHeight ?? 0, height)
    if (nw > 0 && nh > 0) {
      const v = wallOn('notchV') ? (isPlannable(room) ? thickness / 2 : thickness) + GAP : OPEN_EDGE
      const h = wallOn('notchH') ? (isPlannable(room) ? thickness / 2 : thickness) + GAP : OPEN_EDGE
      blocks.push({ kind: 'notch', rect: { x0: width - nw - v, y0: 0, x1: width, y1: nh + h } })
    }
  }
  ;(room.stairs ?? []).forEach((stair) => {
    const { w, h } = stairSize(stair)
    blocks.push({ kind: 'stairs', rect: { x0: stair.x - 0.05, y0: stair.y - 0.05, x1: stair.x + w + 0.05, y1: stair.y + h + 0.05 } })
  })
  ;(room.interiorWalls ?? []).forEach((wall) => {
    const half = (wall.thickness ?? 0.1) / 2 + 0.03
    const rect = { x0: Math.min(wall.x1, wall.x2) - half, y0: Math.min(wall.y1, wall.y2) - half, x1: Math.max(wall.x1, wall.x2) + half, y1: Math.max(wall.y1, wall.y2) + half }
    blocks.push({ kind: 'partition', rect })
    const length = Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1)
    ;(wall.doors ?? []).forEach((door) => {
      // a doorway through a partition: the floor round it, on both sides, is kept clear
      const [from, to] = openingRange(length, door)
      const at = length > 0 ? (from + to) / 2 / length : 0.5
      const cx = wall.x1 + (wall.x2 - wall.x1) * at
      const cy = wall.y1 + (wall.y2 - wall.y1) * at
      const reach = Math.min(door.width, isDoorless(door) ? WALKWAY : LEAF) + ZONE_MARGIN
      const r = door.width / 2 + reach
      zones.push({ id: door.id, rect: { x0: cx - r, y0: cy - r, x1: cx + r, y1: cy + r } })
    })
  })

  const roomBox = { x0: 0, y0: 0, x1: width, y1: height }
  const existing = (room.furniture ?? [])
    .map((item) => ({ item, box: boxOf(item) }))
    .filter(({ item, box }) => !isOutside(item.type) || overlaps(box, roomBox)) // (a car or a tree is not held in the room: it only counts if it stands in it)
    .map(({ item, box }) => {
      const spec = specOf(item.type, item)
      return { id: item.id, type: item.type, box, bottom: spec.bottom, top: spec.top, floor: spec.floor, walkBy: spec.walkBy, figure: isFigure(item.type) }
    })

  return { room, width, height, bounds, edges, wallOn, zones, windows, openings, blocks, existing }
}

// ---- where a piece may stand

// What is wrong with a piece standing in `box` (turned as `rotation`): null when nothing is, else what: 'outside' the walls, 'blocked'
// (the notch, stairs, a partition), 'door' (in front of one), 'window' (tall, in front of one), 'opening' (a wall piece over a door or a
// window), 'floating' (a wall piece not on a wall) or 'piece' (overlapping another). `others` are pieces put in so far, as { box, bottom, top }.
export function problemWith(space, spec, box, others = []) {
  const { bounds } = space
  const e = 1e-6
  if (box.x0 < bounds.x0 - e || box.y0 < bounds.y0 - e || box.x1 > bounds.x1 + e || box.y1 > bounds.y1 + e) return 'outside'
  if (space.blocks.some((b) => overlaps(box, b.rect, 1e-6))) return 'blocked'
  if (spec.mount === 'floor' && spec.floor) {
    if (space.zones.some((z) => overlaps(box, z.rect))) return 'door'
    if (space.windows.some((w) => spec.top > w.sill + 0.005 && overlaps(box, w.rect))) return 'window'
  }
  if (spec.mount === 'wall') {
    if (space.openings.some((o) => overlaps(box, o.rect) && sharesHeight(spec, o))) return 'opening'
    const onWall = ['top', 'bottom', 'left', 'right'].some((key) => space.wallOn(key) && Math.abs(edgeGap(space, key, box)) < 0.03)
    if (!onWall) return 'floating'
  }
  if (space.existing.concat(others).some((o) => overlaps(box, o.box) && sharesHeight(spec, o))) return 'piece'
  return null
}

// how far a box is from the inside face of one of the four sides of the room's floor (0 when it touches it)
function edgeGap(space, key, box) {
  const { bounds } = space
  if (key === 'top') return box.y0 - bounds.y0
  if (key === 'bottom') return bounds.y1 - box.y1
  if (key === 'left') return box.x0 - bounds.x0
  return bounds.x1 - box.x1
}

// ---- how much room there is

// how far one can walk from a side of a box before something is in the way (a wall, a piece, the notch, stairs), up to `cap` metres.
// `side` is the way it faces on the plan: 'top', 'bottom', 'left' or 'right'. Only what stands in your way counts (a fan does not, a person for scale does not).
export function freeAhead(space, box, side, others = [], cap = 2) {
  const { bounds } = space
  const across = side === 'top' || side === 'bottom' ? [box.x0, box.x1] : [box.y0, box.y1]
  const inline = (r) => (side === 'top' || side === 'bottom' ? [r.x0, r.x1] : [r.y0, r.y1])
  const e = BRUSH // (a piece that only brushes the strip does not count as in the way)
  let reach = cap
  const wallAt = { top: box.y0 - bounds.y0, bottom: bounds.y1 - box.y1, left: box.x0 - bounds.x0, right: bounds.x1 - box.x1 }[side]
  reach = Math.min(reach, Math.max(0, wallAt))
  const consider = (r) => {
    const [a0, a1] = inline(r)
    if (Math.min(a1, across[1]) - Math.max(a0, across[0]) <= e) return // (not in line with this side)
    const gap = { top: box.y0 - r.y1, bottom: r.y0 - box.y1, left: box.x0 - r.x1, right: r.x0 - box.x1 }[side]
    if (gap >= -e) reach = Math.min(reach, Math.max(0, gap))
  }
  space.blocks.forEach((b) => consider(b.rect))
  space.existing.concat(others).forEach((o) => {
    if (o.walkBy && o.box !== box) consider(o.box)
  })
  return reach
}

// Can people get from every door of the room to every other, with the furniture where it is? A person needs about half a metre, so
// the floor is looked at in tenth-of-a-metre steps and a step counts when a half-metre square round it is free. `placed` are pieces put in
// so far ({ box, walkBy }). True when there are fewer than two doors, or when a door's own spot is too tight to tell.
export function doorsConnected(space, placed = [], person = 0.5) {
  const doors = space.zones.filter((z) => space.room.doors?.some((d) => d.id === z.id))
  if (doors.length < 2) return true
  const step = 0.1
  const half = person / 2
  const { bounds } = space
  const columns = Math.floor((bounds.x1 - bounds.x0) / step)
  const rows = Math.floor((bounds.y1 - bounds.y0) / step)
  if (columns < 1 || rows < 1) return true
  const obstacles = [...space.blocks.map((b) => b.rect), ...space.existing.concat(placed).filter((o) => o.walkBy).map((o) => o.box)]
  const centre = (i, j) => ({ x: bounds.x0 + (i + 0.5) * step, y: bounds.y0 + (j + 0.5) * step })
  const free = new Map()
  const isFree = (i, j) => {
    if (i < 0 || j < 0 || i >= columns || j >= rows) return false
    const key = j * columns + i
    if (!free.has(key)) {
      const c = centre(i, j)
      const cell = { x0: c.x - half, y0: c.y - half, x1: c.x + half, y1: c.y + half }
      free.set(key, cell.x0 >= bounds.x0 - 1e-6 && cell.y0 >= bounds.y0 - 1e-6 && cell.x1 <= bounds.x1 + 1e-6 && cell.y1 <= bounds.y1 + 1e-6 && !obstacles.some((o) => overlaps(cell, o, 0.001)))
    }
    return free.get(key)
  }
  // each door's own spot: the middle of its patch, snapped to the nearest free step
  const spots = doors
    .map((z) => {
      const mx = (z.rect.x0 + z.rect.x1) / 2
      const my = (z.rect.y0 + z.rect.y1) / 2
      let best = null
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < columns; i++) {
          if (!isFree(i, j)) continue
          const c = centre(i, j)
          const d = Math.hypot(c.x - mx, c.y - my)
          if (d < 0.6 && (!best || d < best.d)) best = { i, j, d }
        }
      }
      return best
    })
    .filter(Boolean)
  if (spots.length < 2) return true // (a door too tight to stand at cannot be judged)
  const seen = new Set([spots[0].j * columns + spots[0].i])
  const queue = [[spots[0].i, spots[0].j]]
  while (queue.length) {
    const [i, j] = queue.shift()
    ;[[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([di, dj]) => {
      const key = (j + dj) * columns + (i + di)
      if (!seen.has(key) && isFree(i + di, j + dj)) {
        seen.add(key)
        queue.push([i + di, j + dj])
      }
    })
  }
  return spots.every((s) => seen.has(s.j * columns + s.i))
}
