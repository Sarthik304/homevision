// Joining two rooms into one, and splitting one room into two. Plain geometry on the rooms the store keeps (metres), with no React and no
// store, so every case can be tested; useHouseStore's joinRooms / splitRoom call this and make the change in one step. Both give back
// { ok: true, rooms, … } with the whole new list of rooms, or { ok: false, reason } with a plain sentence and the rooms untouched (nothing
// is ever half done). Can be joined: two rooms on the same floor, neither locked, each a rectangle or an L standing square on the plan
// (not turned), that share part of a wall, when together they make a rectangle, or an L whose missing corner is at the top right (the only L
// the plan can hold: see constants/lshape.js). Can be split: a rectangle standing square on the plan, by a wall across it or down it that
// does not cut through a door, a window, a picture or an inner wall.
// Wall offsets: a rectangle's top and bottom walls run left to right and its left and right walls top to bottom; an L's six walls run
// clockwise from its top left corner, so its bottom wall runs right to left and its left wall bottom to top.
import { L_WALL_KEYS, MIN_NOTCH, RECT_WALL_KEYS } from '../constants/lshape'
import { MIN_ROOM_SIZE } from '../constants/floorPlan'
import { levelOf } from '../constants/levels'
import { footprint } from './clearance'
import { nextId } from './id'
import { isPlainRect } from './roomAdjacency'
import { stairSize } from './stairs'
import { MAX_BEAMS, MIN_BEAM_LENGTH, beamLength, columnSize, holdBeam, holdColumn } from './structure'
import { roundDisplayLength } from './units'
import { openingRange } from './wallPlan2d'
import { BOUNDARY_PAPER_FACES, boundaryPaper, paperKey } from './wallPapers'

const TOLERANCE = 0.05 // metres: edges this close are one line, and rooms this close touch (as in roomAdjacency.js)
const MIN_SHARED = 0.05 // metres: a shorter shared stretch than this is a corner touching, not a wall
const MIN_PIECE = 0.01 // metres: how much of a wall has to lie along a wall of the joined room to count as part of it
const ON_THE_LINE = 0.005 // metres: how far a thing may reach past a new wall and still be on one side of it
const MAX_NAME_LENGTH = 80 // (what sanitizeRooms keeps)

export const MIN_SPLIT_SIZE = MIN_ROOM_SIZE // metres: no part of a split room is smaller than a room can be drawn

const ALL_WALLS = { top: true, bottom: true, left: true, right: true }
const OPENING_LISTS = ['doors', 'windows', 'pictures']
const ITEM_NAMES = { doors: 'doorway', windows: 'window', pictures: 'picture' }
const WALL_WORDS = { top: 'top', bottom: 'bottom', left: 'left', right: 'right', notchV: 'inside corner', notchH: 'inside corner' }

const round = (value, places = 6) => Math.round(value * 10 ** places) / 10 ** places
const quoted = (name) => `"${name}"`
export const sizeText = (width, height, unit) => `${roundDisplayLength(width, unit, 1)} × ${roundDisplayLength(height, unit, 1)} ${unit}`
const lengthText = (metres, unit) => `${roundDisplayLength(metres, unit, 1)} ${unit}`
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`
const wallsOf = (room) => room.walls ?? ALL_WALLS
// `room[key] = value`, or the key taken off when `value` (a list or a map) is empty: a room with none of something stores nothing
const setUnlessEmpty = (room, key, value) => {
  if (Object.keys(value).length > 0) room[key] = value
  else delete room[key]
}

// ---- a room's outline

// a room's walls as straight lines on the plan, clockwise: { key, axis ('h' runs left-right, 'v' up-down), c (where the line
// is: its y for 'h', its x for 'v'), lo, hi (where it starts and ends along it), normal (-1 / 1: which way the outside is, up
// or left / down or right), dir (1 when its door offsets run from lo to hi, -1 when from hi to lo) }
function edgesOf(room) {
  const { x, y, width: w, height: h } = room
  const edge = (key, axis, c, lo, hi, normal, dir) => ({ key, axis, c, lo, hi, normal, dir })
  if (room.shape === 'L') {
    const nw = Math.min(room.notchWidth, w)
    const nh = Math.min(room.notchHeight, h)
    return [
      edge('top', 'h', y, x, x + w - nw, -1, 1),
      edge('notchV', 'v', x + w - nw, y, y + nh, 1, 1),
      edge('notchH', 'h', y + nh, x + w - nw, x + w, -1, 1),
      edge('right', 'v', x + w, y + nh, y + h, 1, 1),
      edge('bottom', 'h', y + h, x, x + w, 1, -1),
      edge('left', 'v', x, y, y + h, -1, -1),
    ].filter((e) => e.hi - e.lo > 0)
  }
  return [
    edge('top', 'h', y, x, x + w, -1, 1),
    edge('right', 'v', x + w, y, y + h, 1, 1),
    edge('bottom', 'h', y + h, x, x + w, 1, 1),
    edge('left', 'v', x, y, y + h, -1, 1),
  ]
}

// the rectangles a rectangle or an L-shape is made of
function rectsOf(room) {
  const { x, y, width: w, height: h } = room
  if (room.shape !== 'L') return [{ x0: x, y0: y, x1: x + w, y1: y + h }]
  const nw = Math.min(room.notchWidth, w)
  const nh = Math.min(room.notchHeight, h)
  return [
    { x0: x, y0: y, x1: x + w - nw, y1: y + h },
    { x0: x + w - nw, y0: y + nh, x1: x + w, y1: y + h },
  ].filter((r) => r.x1 > r.x0 && r.y1 > r.y0)
}

// where an opening (a door, window or picture) lies along a wall, as the two ends measured along the plan
function spanOn(edge, item) {
  const [from, to] = openingRange(edge.hi - edge.lo, item)
  return edge.dir > 0 ? [edge.lo + from, edge.lo + to] : [edge.hi - to, edge.hi - from]
}

// the `offset` of an opening on a wall that covers [a, b] of the plan along it
function offsetOn(edge, a, b) {
  const middle = (a + b) / 2
  const along = edge.dir > 0 ? middle - edge.lo : edge.hi - middle
  return round(Math.min(1, Math.max(0, along / (edge.hi - edge.lo))), 5)
}

const sameLine = (s, e) => s.axis === e.axis && s.normal === e.normal && Math.abs(s.c - e.c) <= TOLERANCE
const stretch = (s, e) => [Math.max(s.lo, e.lo), Math.min(s.hi, e.hi)]

// ---- joining

const corners = { 'top left': [false, false], 'top right': [true, false], 'bottom left': [false, true], 'bottom right': [true, true] }

// coordinates this close together are one coordinate (the first room's wins), so rooms a few centimetres out still join cleanly
function snapper(values) {
  const sorted = [...values].sort((p, q) => p.v - q.v)
  const groups = []
  sorted.forEach((item) => {
    const last = groups[groups.length - 1]
    if (last && item.v - last[last.length - 1].v <= TOLERANCE) last.push(item)
    else groups.push([item])
  })
  const reps = groups.map((g) => g.reduce((best, item) => (item.rank < best.rank ? item : best)).v)
  return { reps, to: (v) => reps[groups.findIndex((g) => g.some((item) => item.v === v))] }
}

// how two rooms sit against each other, on a grid of every coordinate either has:
// { overlap, shared (metres of wall they have in common), touchAtCorner, gap, shape } — `shape` is what they make together
function relation(a, b) {
  const rectsA = rectsOf(a)
  const rectsB = rectsOf(b)
  const xs = []
  const ys = []
  ;[rectsA, rectsB].forEach((rects, rank) =>
    rects.forEach((r) => {
      xs.push({ v: r.x0, rank }, { v: r.x1, rank })
      ys.push({ v: r.y0, rank }, { v: r.y1, rank })
    })
  )
  const sx = snapper(xs)
  const sy = snapper(ys)
  const snapped = (rects) => rects.map((r) => ({ x0: sx.to(r.x0), x1: sx.to(r.x1), y0: sy.to(r.y0), y1: sy.to(r.y1) }))
  const inA = snapped(rectsA)
  const inB = snapped(rectsB)
  const has = (rects, x, y) => rects.some((r) => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1)

  const cols = sx.reps.length - 1
  const rows = sy.reps.length - 1
  const cell = (i, j) => {
    const x = (sx.reps[i] + sx.reps[i + 1]) / 2
    const y = (sy.reps[j] + sy.reps[j + 1]) / 2
    return { a: has(inA, x, y), b: has(inB, x, y), w: sx.reps[i + 1] - sx.reps[i], h: sy.reps[j + 1] - sy.reps[j] }
  }
  const grid = Array.from({ length: cols }, (_, i) => Array.from({ length: rows }, (_, j) => cell(i, j)))
  const at = (i, j) => grid[i]?.[j]
  const apart = (p, q) => p && q && ((p.a && !p.b && q.b && !q.a) || (p.b && !p.a && q.a && !q.b))

  let overlap = false
  let shared = 0
  let touchAtCorner = false
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const here = grid[i][j]
      if (here.a && here.b) overlap = true
      if (apart(here, at(i + 1, j))) shared += here.h
      if (apart(here, at(i, j + 1))) shared += here.w
      if (apart(here, at(i + 1, j + 1)) || apart(at(i + 1, j), at(i, j + 1))) touchAtCorner = true
    }
  }

  // how far apart they are, when they do not touch
  const gap = Math.min(...rectsA.flatMap((p) => rectsB.map((q) => Math.hypot(Math.max(0, p.x0 - q.x1, q.x0 - p.x1), Math.max(0, p.y0 - q.y1, q.y0 - p.y1)))))

  // what they make together: a rectangle, an L with its missing corner at the top right, or something else
  const x0 = sx.reps[0]
  const x1 = sx.reps[cols]
  const y0 = sy.reps[0]
  const y1 = sy.reps[rows]
  const missing = []
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) if (!grid[i][j].a && !grid[i][j].b) missing.push([i, j])
  let shape = { kind: 'other' }
  if (missing.length === 0) shape = { kind: 'rect', x: x0, y: y0, width: x1 - x0, height: y1 - y0 }
  else {
    const iLo = Math.min(...missing.map(([i]) => i))
    const iHi = Math.max(...missing.map(([i]) => i))
    const jLo = Math.min(...missing.map(([, j]) => j))
    const jHi = Math.max(...missing.map(([, j]) => j))
    if (missing.length === (iHi - iLo + 1) * (jHi - jLo + 1)) {
      const right = iHi === cols - 1
      const bottom = jHi === rows - 1
      const left = iLo === 0
      const top = jLo === 0
      const name = Object.entries(corners).find(([, [r, b]]) => (r ? right && !left : left && !right) && (b ? bottom && !top : top && !bottom))?.[0]
      if (name) shape = { kind: 'corner', corner: name, x: x0, y: y0, width: x1 - x0, height: y1 - y0, notchWidth: x1 - sx.reps[iLo], notchHeight: sy.reps[jHi + 1] - y0 }
    }
  }
  return { overlap, shared, touchAtCorner, gap, shape }
}

// can `a` and `b` be made one room? -> { ok: true, plan: { x, y, width, height, shape, notchWidth?, notchHeight? } } or { ok: false, code, reason }
export function checkJoin(a, b, { unit = 'm' } = {}) {
  const no = (code, reason) => ({ ok: false, code, reason })
  if (!a || !b || a.id === b.id) return no('same', 'Pick a different room to join it with.')
  const locked = [a, b].find((room) => room.locked)
  if (locked) return no('locked', `${quoted(locked.name)} is locked. Unlock it first, then join the rooms.`)
  if (levelOf(a) !== levelOf(b)) return no('floors', 'These two rooms are on different floors, so they cannot be joined.')
  const odd = [a, b].find((room) => room.shape === 'quad' || !(isPlainRect(room) || room.shape === 'L'))
  if (odd) return no('shape', `${quoted(odd.name)} is a four-sided room with free corners. Only rectangles and L-shaped rooms can be joined.`)
  const turned = [a, b].find((room) => room.rotation)
  if (turned) return no('turned', `${quoted(turned.name)} is turned at an angle. Turn it back to 0 degrees first: only rooms that sit square on the plan can be joined.`)

  const { overlap, shared, touchAtCorner, gap, shape } = relation(a, b)
  if (overlap) return no('overlap', 'These two rooms overlap each other. Drag one clear (or use Tidy up rooms) so that they just touch, then join them.')
  if (shared < MIN_SHARED) {
    if (touchAtCorner) return no('corner', 'These two rooms only touch at a corner. To join them they have to share part of a wall.')
    return no('apart', gap > 0 ? `There is a gap of ${lengthText(gap, unit)} between these two rooms. Drag them together (or use Tidy up rooms) so that they touch, then join them.` : 'These two rooms do not touch.')
  }
  if (shape.kind === 'other') return no('shape', 'Together these two rooms would make a shape that is not a rectangle or an L (a T, a U or a room with a hole in it), and HomeVision can only draw those as separate rooms.')
  if (shape.kind === 'corner') {
    if (shape.corner !== 'top right') return no('corner-shape', `Together these two rooms would make an L-shaped room with its missing corner at the ${shape.corner}. HomeVision can only draw an L whose missing corner is at the top right, so these two stay as separate rooms.`)
    if (shape.notchWidth < MIN_NOTCH || shape.notchHeight < MIN_NOTCH || shape.width - shape.notchWidth < MIN_NOTCH || shape.height - shape.notchHeight < MIN_NOTCH) {
      return no('small', 'Together these two rooms would leave an L with a corner too small to draw. Make the rooms a little bigger or smaller, then join them.')
    }
  }
  const { kind, corner: _corner, ...plan } = shape
  return { ok: true, plan: { ...plan, shape: kind === 'rect' ? 'rect' : 'L' } }
}

// the other rooms on `room`'s floor that touch it (along a wall, at a corner, or by overlapping), with whether each can be
// joined to it: [{ room, check }]
export function joinCandidates(rooms, roomId, options) {
  const room = rooms.find((r) => r.id === roomId)
  if (!room) return []
  return rooms
    .filter((other) => {
      if (other.id === roomId || levelOf(other) !== levelOf(room)) return false
      const { overlap, shared, touchAtCorner } = relation(room, other)
      return overlap || shared >= MIN_SHARED || touchAtCorner
    })
    .map((other) => ({ room: other, check: checkJoin(room, other, options) }))
}

// a name for two rooms made one: "Living Room and Dining" (or just the longer one when it already says both)
export function joinedName(a, b) {
  const [first, second] = [a.name.trim(), b.name.trim()]
  const has = (whole, part) => whole.toLowerCase().includes(part.toLowerCase())
  if (!second || has(first, second)) return first
  if (!first || has(second, first)) return second
  return `${first} and ${second}`.slice(0, MAX_NAME_LENGTH)
}

// the joined room's own box, from the plan checkJoin worked out (to the micrometre, so rooms a hair out still make one clean rectangle)
const joinedBox = (plan) => ({ x: plan.x, y: plan.y, width: round(plan.width), height: round(plan.height), shape: plan.shape, ...(plan.shape === 'L' ? { notchWidth: round(plan.notchWidth), notchHeight: round(plan.notchHeight) } : {}) })

// every item of `key` ('doors', 'windows', 'pictures') in `room`, carried to the walls of the joined room: [{ item, wall }] for
// those that stay (their `wall` and `offset` made over for the new wall) and ids of those that go (they were on the wall between)
function carryOpenings(room, key, joinedEdges) {
  const sources = edgesOf(room)
  const kept = []
  const gone = []
  ;(room[key] ?? []).forEach((item) => {
    const source = sources.find((s) => s.key === item.wall)
    if (!source) return gone.push(item.id)
    const [from, to] = spanOn(source, item)
    const target = joinedEdges.find((e) => {
      if (!sameLine(source, e)) return false
      const [lo, hi] = stretch(source, e)
      return from >= lo - TOLERANCE && to <= hi + TOLERANCE
    })
    if (!target) return gone.push(item.id)
    kept.push({ ...item, wall: target.key, offset: offsetOn(target, from, to) })
  })
  return { kept, gone }
}

// a list in which every item has an id of its own (two rooms' lists can be put side by side, and ids must not clash)
function withDistinctIds(list) {
  const seen = new Set()
  return list.map((item) => {
    if (!seen.has(item.id)) {
      seen.add(item.id)
      return item
    }
    const id = nextId()
    seen.add(id)
    return { ...item, id }
  })
}

// Joins `otherId` into `primaryId`: one room where the two were, which is the first room made bigger, so it keeps its name (unless
// `name` says otherwise), colours, finishes, floor and place in the list. The wall between them is gone, with the doors, windows and
// pictures on it; everything else keeps its place on the plan. -> { ok, rooms, room, removedItems (how many), mixedWalls (names of
// walls the two rooms did not agree on) } or { ok: false, reason }
export function joinRooms(rooms, primaryId, otherId, { name, unit = 'm' } = {}) {
  const a = rooms.find((r) => r.id === primaryId)
  const b = rooms.find((r) => r.id === otherId)
  const check = checkJoin(a, b, { unit })
  if (!check.ok) return check
  const joined = joinedBox(check.plan)
  const isL = joined.shape === 'L'
  const edges = edgesOf(joined)
  const sourceEdges = [a, b].flatMap((room) => edgesOf(room).map((s) => ({ room, s })))

  // each wall of the joined room is made of stretches of the walls of the two rooms: it is on if any of them was
  const walls = {}
  const wallColors = {}
  const outsideColors = {}
  const wallPapers = {}
  const wallHeights = {}
  const loadBearing = {}
  const mixedWalls = []
  edges.forEach((e) => {
    const pieces = sourceEdges
      .filter(({ s }) => sameLine(s, e))
      .map(({ room, s }) => {
        const [lo, hi] = stretch(s, e)
        return { room, key: s.key, length: hi - lo, on: Boolean(wallsOf(room)[s.key]), marked: room.loadBearing?.[s.key] === true }
      })
      .filter((piece) => piece.length > MIN_PIECE)
    walls[e.key] = pieces.length === 0 || pieces.some((piece) => piece.on)
    if (pieces.some((p) => p.on && p.length > MIN_SHARED) && pieces.some((p) => !p.on && p.length > MIN_SHARED)) mixedWalls.push(WALL_WORDS[e.key])
    // a wall's own colour comes from the longest stretch of it that was the first room's, else the second's
    const best = [...pieces].sort((p, q) => (q.room === a) - (p.room === a) || q.length - p.length)[0]
    const colour = best?.room.wallColors?.[best.key]
    if (colour) wallColors[e.key] = colour
    const outside = best?.room.outsideColors?.[best.key]
    if (outside) outsideColors[e.key] = outside
    // (and its wallpaper, on either face, the same way)
    BOUNDARY_PAPER_FACES.forEach((face) => {
      const paper = boundaryPaper(best?.room, best?.key, face)
      if (paper) wallPapers[paperKey(e.key, face)] = paper
    })
    const lowered = best?.room.wallHeights?.[best.key] // (and its height, if it is a lower wall)
    if (lowered) wallHeights[e.key] = lowered
    // a wall stays marked load-bearing when any stretch of it was (a note is better kept than lost)
    if (pieces.some((p) => p.marked && p.on)) loadBearing[e.key] = true
  })

  const removed = new Set()
  const carried = Object.fromEntries(OPENING_LISTS.map((key) => [key, []]))
  ;[a, b].forEach((room) =>
    OPENING_LISTS.forEach((key) => {
      const { kept, gone } = carryOpenings(room, key, edges)
      carried[key].push(...kept)
      gone.forEach((id) => removed.add(`${key === 'pictures' ? 'p' : 'o'}:${id}`)) // (a doorway two rooms share is one thing, counted once)
    })
  )
  // a wall that holds a door or window is a wall
  OPENING_LISTS.forEach((key) => carried[key].forEach((item) => { walls[item.wall] = true }))

  // both rooms' items of `key` (with ids of their own), their `xs` and `ys` coordinates moved to where each room stands in the joined one
  const pooled = (key, xs, ys) =>
    withDistinctIds(
      [a, b].flatMap((room) =>
        (room[key] ?? []).map((item) => ({
          ...item,
          ...Object.fromEntries([...xs.map((f) => [f, round(item[f] + (room.x - joined.x))]), ...ys.map((f) => [f, round(item[f] + (room.y - joined.y))])]),
        }))
      )
    )
  const merged = {
    ...a,
    ...joined,
    name: (name ?? '').trim() ? name.trim().slice(0, MAX_NAME_LENGTH) : a.name,
    walls: Object.fromEntries((isL ? L_WALL_KEYS : RECT_WALL_KEYS).map((key) => [key, walls[key] ?? true])),
    wallColors,
    doors: withDistinctIds(carried.doors),
    windows: withDistinctIds(carried.windows),
    pictures: withDistinctIds(carried.pictures),
    interiorWalls: pooled('interiorWalls', ['x1', 'x2'], ['y1', 'y2']),
    furniture: pooled('furniture', ['x'], ['y']),
  }
  if (a.stairs !== undefined || b.stairs !== undefined) merged.stairs = pooled('stairs', ['x'], ['y'])
  setUnlessEmpty(merged, 'outsideColors', outsideColors)
  setUnlessEmpty(merged, 'wallPapers', wallPapers)
  setUnlessEmpty(merged, 'wallHeights', wallHeights)
  setUnlessEmpty(merged, 'loadBearing', loadBearing)
  setUnlessEmpty(merged, 'columns', pooled('columns', ['x'], ['y']))
  // beams go with their rooms too (a joined room holds no more than a room can: the ones over are left out, and the person is told)
  const allBeams = pooled('beams', ['x1', 'x2'], ['y1', 'y2'])
  setUnlessEmpty(merged, 'beams', allBeams.slice(0, MAX_BEAMS))
  if (!isL) {
    delete merged.notchWidth
    delete merged.notchHeight
    if (a.shape === 'L') merged.shape = 'rect'
  }

  const next = rooms.filter((r) => r.id !== b.id).map((r) => (r.id === a.id ? merged : r))
  return { ok: true, rooms: next, room: merged, firstName: a.name, secondName: b.name, removedItems: removed.size, mixedWalls: [...new Set(mixedWalls)], lostLoadBearing: loadBearingLostIn([a, b], edges), lostPapers: [a, b].reduce((n, room) => n + Object.keys(room.wallPapers ?? {}).length, 0) - Object.keys(wallPapers).length, lostBeams: Math.max(0, allBeams.length - MAX_BEAMS) }
}

// The walls marked load-bearing that the two rooms lose by being joined: each one's name ('the top wall of "Kitchen"') for a wall of either room
// that is marked and does not run all along a wall of the joined room (it was between the two rooms, so it is taken away).
function loadBearingLostIn(pair, joinedEdges) {
  const lost = []
  pair.forEach((room) =>
    edgesOf(room).forEach((s) => {
      if (room.loadBearing?.[s.key] !== true || wallsOf(room)[s.key] === false) return
      const covered = joinedEdges.filter((e) => sameLine(s, e)).reduce((total, e) => total + Math.max(0, stretch(s, e)[1] - stretch(s, e)[0]), 0)
      if (covered < s.hi - s.lo - TOLERANCE) lost.push(`the ${WALL_WORDS[s.key] ?? s.key} wall of ${quoted(room.name)}`)
    })
  )
  return lost
}

// the walls marked load-bearing that joining these two rooms would take away (see joinRooms), named: [] when none, or when they cannot be joined
export function loadBearingLostInJoin(a, b, options) {
  const check = checkJoin(a, b, options)
  if (!check.ok) return []
  return loadBearingLostIn([a, b], edgesOf(joinedBox(check.plan)))
}

// what to tell the person after a join (a short sentence or two)
export function joinMessage(result) {
  const parts = [`Joined ${quoted(result.firstName)} and ${quoted(result.secondName)} into one room.`]
  const n = result.removedItems
  if (n === 1) parts.push('A doorway, window or picture on the wall between them was taken out.')
  else if (n > 1) parts.push(`${n} doorways, windows or pictures on the wall between them were taken out.`)
  if (result.lostLoadBearing?.length > 0) parts.push(`${result.lostLoadBearing.length === 1 ? 'A wall' : 'Walls'} marked load-bearing went with it (${result.lostLoadBearing.join(' and ')}): check with your architect.`)
  if (result.lostPapers > 0) parts.push(`${result.lostPapers === 1 ? 'A wallpaper' : `${result.lostPapers} wallpapers`} on a wall that went was taken off.`)
  if (result.lostBeams > 0) parts.push(`A room holds no more than ${MAX_BEAMS} beams, so ${result.lostBeams === 1 ? 'one beam was' : `${result.lostBeams} beams were`} left out.`)
  const walls = result.mixedWalls
  if (walls.length > 0) parts.push(`Check the ${walls.join(' and ')} ${walls.length === 1 ? 'wall' : 'walls'}: the two rooms did not agree, so ${walls.length === 1 ? 'it is' : 'they are'} on.`)
  return parts.join(' ')
}

// ---- splitting

const ACROSS = { along: 'y', extent: 'height', crossed: ['left', 'right'], firstCut: 'bottom', secondCut: 'top' } // a wall running across: a top room and a bottom room
const DOWN = { along: 'x', extent: 'width', crossed: ['top', 'bottom'], firstCut: 'right', secondCut: 'left' } // a wall running down: a left room and a right room
const AXES = { across: ACROSS, down: DOWN }

// the stretch [from, to] of an item along the line a split cuts through, measured from the room's top (or left)
const reach = {
  furniture: (item, along) => {
    const points = footprint(item).map((p) => p[along])
    return [Math.min(...points), Math.max(...points)]
  },
  stairs: (item, along) => {
    const { w, h } = stairSize(item)
    return along === 'x' ? [item.x, item.x + w] : [item.y, item.y + h]
  },
  interiorWalls: (item, along) => (along === 'x' ? [Math.min(item.x1, item.x2), Math.max(item.x1, item.x2)] : [Math.min(item.y1, item.y2), Math.max(item.y1, item.y2)]),
}

// which room an item goes to, 0 (the top / left one) or 1: the one it is in, and the one with more of it when it is on the line
function sideOf([from, to], at) {
  if (to <= at + ON_THE_LINE) return { side: 0, onTheLine: false }
  if (from >= at - ON_THE_LINE) return { side: 1, onTheLine: false }
  return { side: at - from >= to - at ? 0 : 1, onTheLine: true }
}

// what stops `room` being split by a wall at `at` (metres from its top for 'across', from its left for 'down'): a sentence, or null
function blocker(room, axis, at) {
  const { along, extent, crossed } = AXES[axis]
  const length = room[extent]
  for (const key of OPENING_LISTS) {
    for (const item of room[key] ?? []) {
      if (!crossed.includes(item.wall)) continue
      const [from, to] = openingRange(length, item)
      if (from < at - ON_THE_LINE && to > at + ON_THE_LINE) {
        return `A ${ITEM_NAMES[key]} on the ${item.wall} wall would be cut in two by that wall. Move the new wall, or slide the ${ITEM_NAMES[key]} along its wall, first.`
      }
    }
  }
  const inner = (room.interiorWalls ?? []).find((wall) => {
    const [from, to] = reach.interiorWalls(wall, along)
    return from < at - ON_THE_LINE && to > at + ON_THE_LINE
  })
  if (inner) return 'An inner wall of this room runs across that line. Move the new wall, or move or shorten the inner wall, first.'
  return null
}

// can `room` be split by a wall at `at`? -> { ok: true } or { ok: false, code, reason }
export function checkSplit(room, axis, at, { unit = 'm' } = {}) {
  const no = (code, reason) => ({ ok: false, code, reason })
  if (!room) return no('missing', 'That room is not there any more.')
  if (room.locked) return no('locked', 'This room is locked. Unlock it first, then split it.')
  if (room.shape === 'quad') return no('shape', 'This is a four-sided room with free corners. Only a plain rectangle can be split.')
  if (room.shape === 'L') return no('shape', 'This is an L-shaped room. Only a plain rectangle can be split.')
  if (room.rotation) return no('turned', 'This room is turned at an angle. Turn it back to 0 degrees first: only a room that sits square on the plan can be split.')
  if (!AXES[axis]) return no('axis', 'Choose whether the new wall runs across the room or down it.')
  const length = room[AXES[axis].extent]
  if (length < 2 * MIN_SPLIT_SIZE - 1e-9) return no('small', `This room is only ${lengthText(length, unit)} ${axis === 'across' ? 'deep' : 'wide'}, so it cannot be split that way: each part has to be at least ${lengthText(MIN_SPLIT_SIZE, unit)}.`)
  if (!Number.isFinite(at) || at < MIN_SPLIT_SIZE - 1e-9 || at > length - MIN_SPLIT_SIZE + 1e-9) {
    return no('range', `Put the wall between ${lengthText(MIN_SPLIT_SIZE, unit)} and ${lengthText(length - MIN_SPLIT_SIZE, unit)} from the ${axis === 'across' ? 'top' : 'left'}: each part has to be at least ${lengthText(MIN_SPLIT_SIZE, unit)}.`)
  }
  const stopped = blocker(room, axis, at)
  return stopped ? no('in-the-way', stopped) : { ok: true }
}

// where to offer the new wall to begin with: the middle, or the nearest place to it that does not cut through anything
// (null when there is no such place)
export function suggestSplitAt(room, axis, options) {
  const length = room?.[AXES[axis]?.extent]
  if (!(length >= 2 * MIN_SPLIT_SIZE)) return null
  const middle = round(length / 2, 3)
  const step = 0.05
  for (let k = 0; middle - k * step >= MIN_SPLIT_SIZE - 1e-9 || middle + k * step <= length - MIN_SPLIT_SIZE + 1e-9; k++) {
    for (const at of [middle - k * step, middle + k * step]) {
      if (at >= MIN_SPLIT_SIZE - 1e-9 && at <= length - MIN_SPLIT_SIZE + 1e-9 && checkSplit(room, axis, round(at, 3), options).ok) return round(at, 3)
    }
  }
  return null
}

// "Bedroom 1" -> "Bedroom 1 (2)" (then "(3)"…), whichever is not taken
export function splitName(name, rooms) {
  const base = name.replace(/ \(\d+\)$/, '').trim() || 'Room'
  const taken = new Set(rooms.map((r) => r.name))
  for (let n = 2; ; n++) {
    const candidate = `${base.slice(0, MAX_NAME_LENGTH - ` (${n})`.length)} (${n})`
    if (!taken.has(candidate)) return candidate
  }
}

// Splits a rectangle by a wall `at` metres from its top ('across') or left ('down'): the first room is the original made smaller
// (same id, name, colours and place in the list), the second is new, next to it, with the same colours and finishes. Doors,
// windows and pictures go to the room whose stretch of wall they are on; furniture, stairs and inner walls go to the room they
// are in, and a piece of furniture across the line goes to the bigger side and is moved clear of the new wall.
// -> { ok, rooms, first, second, movedPieces (how many) } or { ok: false, reason }
export function splitRoom(rooms, roomId, { axis, at, name, unit = 'm', newId = nextId } = {}) {
  const room = rooms.find((r) => r.id === roomId)
  const check = checkSplit(room, axis, at, { unit })
  if (!check.ok) return check
  const { along, extent, crossed, firstCut, secondCut } = AXES[axis]
  const cut = round(at, 4)
  const length = room[extent]
  const sizes = [cut, round(length - cut, 4)]
  const origin = [0, cut]

  const make = (side) => {
    const newWall = side === 0 ? firstCut : secondCut
    const walls = Object.fromEntries(RECT_WALL_KEYS.map((key) => [key, Boolean(wallsOf(room)[key])]))
    walls[newWall] = true // (the new wall: each room builds its half)
    // the new wall has no colour, height or mark yet: what the old wall there had is the other room's
    const without = (map) => Object.fromEntries(Object.entries(map ?? {}).filter(([key]) => key !== newWall))
    const withoutPapers = (map) => Object.fromEntries(Object.entries(map ?? {}).filter(([key]) => !key.startsWith(`${newWall}:`))) // (a wallpaper is on a face of a wall: 'top:inside')
    const half = {
      ...room,
      id: side === 0 ? room.id : newId(),
      name: side === 0 ? room.name : (name ?? '').trim().slice(0, MAX_NAME_LENGTH) || splitName(room.name, rooms),
      [along]: room[along] + origin[side],
      [extent]: sizes[side],
      walls,
      wallColors: without(room.wallColors),
      doors: [],
      windows: [],
      pictures: [],
      interiorWalls: [],
      furniture: [],
      columns: [], // (each column goes to the room it stands in, below)
      beams: [], // (and each beam, cut in two when it crosses the new wall)
      ...(room.stairs !== undefined ? { stairs: [] } : {}),
    }
    setUnlessEmpty(half, 'outsideColors', without(room.outsideColors))
    setUnlessEmpty(half, 'wallPapers', withoutPapers(room.wallPapers))
    setUnlessEmpty(half, 'wallHeights', without(room.wallHeights))
    setUnlessEmpty(half, 'loadBearing', without(room.loadBearing))
    return half
  }
  const halves = [make(0), make(1)]

  // doors, windows and pictures: on a wall the new wall runs along, the whole wall goes to the room that has it; on one it
  // runs across, each goes to the room whose stretch of it the opening is on, its place made over for the shorter wall
  OPENING_LISTS.forEach((key) =>
    (room[key] ?? []).forEach((item) => {
      if (!crossed.includes(item.wall)) {
        halves[item.wall === secondCut ? 0 : 1][key].push(item) // (the first room keeps the wall the second one's new wall faces)
        return
      }
      const [from, to] = openingRange(length, item)
      const { side } = sideOf([from, to], cut)
      const into = (Math.max(from, origin[side]) + Math.min(to, origin[side] + sizes[side])) / 2 - origin[side]
      halves[side][key].push({ ...item, offset: round(Math.min(1, Math.max(0, into / sizes[side])), 5) })
    })
  )

  // furniture, stairs, inner walls: each goes to the room it is in, its place measured from that room's corner
  let movedPieces = 0
  const moveAlong = (item, by) => ({ ...item, [along]: round(item[along] + by) })
  ;(room.furniture ?? []).forEach((item) => {
    const [from, to] = reach.furniture(item, along)
    const { side, onTheLine } = sideOf([from, to], cut)
    let by = -origin[side]
    if (onTheLine) {
      // a piece across the line is slid just far enough to stand wholly inside the room it goes to, when it fits there
      movedPieces += 1
      const local = from - origin[side]
      if (to - from <= sizes[side]) by += Math.max(0, Math.min(local, sizes[side] - (to - from))) - local
    }
    halves[side].furniture.push(moveAlong(item, by))
  })
  ;(room.stairs ?? []).forEach((item) => {
    const { side } = sideOf(reach.stairs(item, along), cut)
    halves[side].stairs.push(moveAlong(item, -origin[side]))
  })
  ;(room.interiorWalls ?? []).forEach((wall) => {
    const { side } = sideOf(reach.interiorWalls(wall, along), cut)
    const [a, b] = along === 'x' ? ['x1', 'x2'] : ['y1', 'y2']
    halves[side].interiorWalls.push({ ...wall, [a]: round(wall[a] - origin[side]), [b]: round(wall[b] - origin[side]) })
  })

  // columns: each goes to the room its middle is in, held inside that room
  ;(room.columns ?? []).forEach((column) => {
    const reachOf = columnSize(column) / 2
    const { side } = sideOf([column[along] - reachOf, column[along] + reachOf], cut)
    halves[side].columns.push(holdColumn(halves[side], { ...column, [along]: round(column[along] - origin[side]) }))
  })
  halves.forEach((half) => setUnlessEmpty(half, 'columns', half.columns))

  // beams: one that lies on a side of the new wall goes to that room; one that crosses it is cut in two at the wall, a piece in each room (a piece
  // too short to be a beam is left out). `from` and `to` are the beam's two ends along the wall's own direction, `fromOther` and `toOther` across it.
  const [from, to] = along === 'x' ? ['x1', 'x2'] : ['y1', 'y2']
  const [fromOther, toOther] = along === 'x' ? ['y1', 'y2'] : ['x1', 'x2']
  ;(room.beams ?? []).forEach((beam) => {
    const { side, onTheLine } = sideOf([Math.min(beam[from], beam[to]), Math.max(beam[from], beam[to])], cut)
    const pieces = [[side, beam]]
    if (onTheLine) {
      // where the beam meets the new wall, across the room, and the piece of the beam on each side of it
      const meets = beam[fromOther] + ((cut - beam[from]) / (beam[to] - beam[from])) * (beam[toOther] - beam[fromOther])
      const startsFirst = beam[from] <= cut // (its first end is in the top or left room)
      const nearStart = startsFirst ? { ...beam, [to]: cut, [toOther]: meets } : { ...beam, [from]: cut, [fromOther]: meets }
      const nearEnd = startsFirst ? { ...beam, [from]: cut, [fromOther]: meets } : { ...beam, [to]: cut, [toOther]: meets }
      pieces.splice(0, 1, [0, nearStart], [1, nearEnd])
    }
    pieces.forEach(([half, piece], i) => {
      const placed = holdBeam(halves[half], { ...piece, id: i === 0 ? piece.id : newId(), [from]: round(piece[from] - origin[half]), [to]: round(piece[to] - origin[half]) })
      if (beamLength(placed) >= MIN_BEAM_LENGTH - 1e-9) halves[half].beams.push(placed)
    })
  })
  halves.forEach((half) => setUnlessEmpty(half, 'beams', half.beams))

  const next = rooms.flatMap((r) => (r.id === room.id ? halves : [r]))
  return { ok: true, rooms: next, first: halves[0], second: halves[1], movedPieces }
}

// what to tell the person after a split
export function splitMessage(result) {
  const parts = [`Split ${quoted(result.first.name)} into ${quoted(result.first.name)} and ${quoted(result.second.name)}.`]
  if (result.movedPieces > 0) parts.push(`${plural(result.movedPieces, 'piece of furniture was', 'pieces of furniture were')} on the new wall, so ${result.movedPieces === 1 ? 'it was' : 'they were'} moved into the bigger side.`)
  return parts.join(' ')
}
