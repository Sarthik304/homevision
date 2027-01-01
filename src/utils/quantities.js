// What the plan is made of, counted: the shopping list (furniture and fittings, by kind and size) and the bill of quantities
// (floor, walls, paint, doors, windows, stairs) that someone prices a build from. Everything is counted from the plan's data, the
// same walls, floors and openings the plan, the Area card and the 3D view draw, so the lists agree with them:
//   - the floor to cover is each room's carpet area, so it adds up to the carpet area on the Area card;
//   - the walls are the masonry the plan draws (wallPlan.js), so their footprint plus the partitions inside rooms is what the Area
//     card calls built-up less carpet;
//   - paint is the faces of those walls that you can see, less the doors and windows cut through them.
// There are NO prices here: they differ from place to place, so each list has an empty Price column to fill in. Quantities are in the
// plan's unit and are exactly what the drawing needs; nothing is added for waste (the notes say so). Framework-free, for testing.
import { STOREY_HEIGHT, WALL_HEIGHT, levelCount, levelName, levelOf, roomsOnLevel } from '../constants/levels'
import { DEFAULT_SILL, DOOR_PRESETS, WINDOW_PRESETS, isDoorless, presetLabel } from '../constants/openings'
import { FLOOR_MATERIALS, floorItemName } from '../constants/floors'
import { FURNITURE_CATEGORIES, furnitureKind } from '../constants/furniture'
import { getLEdges } from '../constants/lshape'
import { AREA_UNIT, houseAreas } from './areas'
import { STANDARD_DOOR_HEIGHT } from './measureList'
import { ownedDoors, ownedWindows } from './doorLeaf'
import { partnerFor } from './sharedOpenings'
import { roomWallEdges, sharedStretches } from './sharedWalls'
import { STAIR_STEPS, stairSize, stairTurn } from './stairs'
import { toDisplayLength } from './units'
import { firstIndexAtLeast, getWallPlan, uniqueSorted } from './wallPlan'
import { indoorsOf, innerStretches } from './wallKinds'
import { isPlannable } from './plannable'
import { wallMasonryRects } from './wallPlan2d'
import { boundaryHeight, interiorHeight, isLowered } from './wallHeight'
import { beamDepth, beamLength, beamWidth, columnSize, isRoundColumn } from './structure'
import { noteInRooms, noteText } from './paintColours'
import { roomFinish } from '../constants/wallFinishes'
import { roomPaint } from '../constants/paintFinishes'
import { boundaryPaper, interiorPaper } from './wallPapers'
import { outerThickness, partitionThickness, thicknessBoth } from './wallThickness'

const EPS = 1e-6
const MITRE_LIMIT = Math.PI - 0.35 // (as wallGeometry.js: beyond this a corner is too sharp to have a mitre)
const FACE_REACH = 0.4 // metres: how far from a room's outline a wall face may lie and still be counted as that wall

// ---- saying quantities in the plan's unit

const LENGTH_UNIT = { m: 'm', yd: 'yd', ft: 'ft', in: 'in' }
const VOLUME_UNIT = { m: 'm³', yd: 'yd³', ft: 'cu ft', in: 'cu in' }
const DECIMALS = { length: { m: 2, yd: 2, ft: 1, in: 1 }, area: { m: 2, yd: 2, ft: 1, in: 0 }, volume: { m: 2, yd: 2, ft: 1, in: 0 } }
const SIZE_DECIMALS = { m: 2, yd: 2, ft: 1, in: 0 }

// metres, square metres or cubic metres -> the plan's unit, rounded to what a quantity is good for
export function inUnit(measure, value, unit) {
  const per = toDisplayLength(1, unit)
  const shown = measure === 'area' ? value * per * per : measure === 'volume' ? value * per ** 3 : measure === 'length' ? value * per : value
  if (measure === 'count') return Math.round(shown)
  const factor = 10 ** DECIMALS[measure][unit]
  return Math.round(shown * factor) / factor
}

export const unitText = (measure, unit) => (measure === 'area' ? (AREA_UNIT[unit] ?? unit) : measure === 'volume' ? (VOLUME_UNIT[unit] ?? unit) : measure === 'length' ? (LENGTH_UNIT[unit] ?? unit) : 'pcs')

// "1,379.0": the number as people read it, with the decimals this measure keeps
export function quantityText(measure, qty, unit) {
  if (measure === 'count') return qty.toLocaleString('en-US')
  const places = DECIMALS[measure][unit]
  return qty.toLocaleString('en-US', { minimumFractionDigits: places, maximumFractionDigits: places })
}

// "6.6" for a length in metres, said in the plan's unit with no trailing zeros
const dim = (metres, unit) => {
  const factor = 10 ** SIZE_DECIMALS[unit]
  return String(Math.round(toDisplayLength(metres, unit) * factor) / factor)
}
const sizeText = (parts, unit) => `${parts.map((metres) => dim(metres, unit)).join(' × ')} ${LENGTH_UNIT[unit] ?? unit}`

// a size that stays the same for pieces that are "the same size" even when a unit conversion left a hair of difference
const cm = (metres) => Math.round(metres * 100)

// ---- where things are, in words

function whereText(list, rooms) {
  const several = levelCount(rooms) > 1
  const found = new Map()
  list.forEach((room) => found.set(room.id, { room, count: (found.get(room.id)?.count ?? 0) + 1 }))
  return [...found.values()].map(({ room, count }) => `${room.name}${count > 1 ? ` ×${count}` : ''}${several ? ` (${levelName(levelOf(room))})` : ''}`).join(', ')
}

const hexOf = (value) => (typeof value === 'string' && /^#[0-9a-f]{3,8}$/i.test(value) ? value.toLowerCase() : '')

// ---- the walls

// how thick the wall a layer belongs to is: the wall's own thickness, or (where it is thicker in some stretches than others) that of the
// stretch the layer is in
function thicknessAt(def, middle) {
  if (!def.halves) return 2 * def.pictureDepth
  const near = (s) => (middle < s.s0 ? s.s0 - middle : middle > s.s1 ? middle - s.s1 : 0)
  return 2 * def.halves.reduce((best, s) => (near(s) < near(best) ? s : best)).half
}

// a plain or L-shaped room that is not turned, as one or two rectangles in house metres
function footprint(room) {
  const { x, y, width: w, height: h } = room
  if (room.shape !== 'L') return [{ x, y, w, h }]
  const nw = Math.min(room.notchWidth ?? 0, w)
  const nh = Math.min(room.notchHeight ?? 0, h)
  return [
    { x, y, w: w - nw, h },
    { x: x + w - nw, y: y + nh, w: nw, h: h - nh },
  ].filter((r) => r.w > EPS && r.h > EPS)
}

// a plannable room's outline as straight edges in house metres: [{ key, horizontal, at, lo, hi }]
function outlineLines(room) {
  const { x, y, width: w, height: h } = room
  const edges =
    room.shape === 'L'
      ? getLEdges(w, h, room.notchWidth ?? 0, room.notchHeight ?? 0)
      : [
          { key: 'top', from: { x: 0, y: 0 }, to: { x: w, y: 0 } },
          { key: 'right', from: { x: w, y: 0 }, to: { x: w, y: h } },
          { key: 'bottom', from: { x: w, y: h }, to: { x: 0, y: h } },
          { key: 'left', from: { x: 0, y: h }, to: { x: 0, y: 0 } },
        ]
  return edges.map(({ key, from, to }) => {
    const horizontal = Math.abs(to.y - from.y) < EPS
    return horizontal
      ? { key, horizontal, at: y + from.y, lo: x + Math.min(from.x, to.x), hi: x + Math.max(from.x, to.x) }
      : { key, horizontal, at: x + from.x, lo: y + Math.min(from.y, to.y), hi: y + Math.max(from.y, to.y) }
  })
}

// which wall of the room a stretch of wall face (at `at` across, `middle` along) belongs to: the nearest outline edge running the same way
function wallKeyOf(lines, horizontal, at, middle) {
  let best = null
  lines.forEach((line) => {
    if (line.horizontal !== horizontal) return
    const off = Math.abs(line.at - at)
    if (off > FACE_REACH || middle < line.lo - FACE_REACH || middle > line.hi + FACE_REACH) return
    if (!best || off < best.off) best = { key: line.key, off }
  })
  return best?.key ?? null
}

const add = (map, key, amount) => map.set(key, (map.get(key) ?? 0) + amount)

// the entry of `map` under `key`, put there (as `fresh`) first when there is none
const entryFor = (map, key, fresh) => {
  if (!map.has(key)) map.set(key, fresh)
  return map.get(key)
}

const insidePolygon = (points, x, y) =>
  points.reduce((isIn, p, i) => {
    const q = points[(i + 1) % points.length]
    return p.y > y !== q.y > y && x < ((q.x - p.x) * (y - p.y)) / (q.y - p.y) + p.x ? !isIn : isIn
  }, false)

// The walls of one floor's plain and L-shaped rooms that are not turned (planned together, see wallPlan.js), cut into little cells
// so that a stretch of wall face can be told from the floor beside it and from the outdoors:
//   -> { rects: [{ x0, y0, x1, y1, room, key, thickness }]  every box of masonry,
//        inside: Map(roomId -> Map(wallKey -> length))     the wall you see from inside each room, along its walls,
//        outside: Map(roomId -> Map(wallKey -> length)),  the wall that faces the outdoors, by the room that built it
//        owners: [Map(roomId -> area)] }                   for each box of masonry, whose it is (for the room-by-room count): each little cell of it goes
//                                                           equally to the rooms whose floor is beside it, so a wall between two rooms is half each and an
//                                                           outside wall is the room's inside it; a cell with no room beside it (a corner) is its builder's
// An open area with no rooms round it (a deck, a garden) is outdoors: the wall beside it is an outside wall, not one of its walls. So is the wall
// beside a turned or four-sided room (`others`, their outlines) not: that is a wall between two rooms.
function plannedWalls(planned, plan, indoors, others) {
  const rects = []
  planned.forEach((room) =>
    (plan.get(room.id) ?? []).forEach((def) =>
      def.layers.forEach((layer) => {
        const [r] = wallMasonryRects(room, { ...def, layers: [layer] })
        if (!r) return
        rects.push({ x0: room.x + r.x, y0: room.y + r.y, x1: room.x + r.x + r.w, y1: room.y + r.y + r.h, room, key: def.key, thickness: thicknessAt(def, (layer.s0 + layer.s1) / 2) })
      })
    )
  )
  const inside = new Map()
  const outside = new Map()
  const owners = rects.map(() => new Map())
  if (rects.length === 0) return { rects, inside, outside, owners }

  const feet = planned.map(footprint)
  const xs = uniqueSorted([...rects.flatMap((r) => [r.x0, r.x1]), ...feet.flat().flatMap((f) => [f.x, f.x + f.w])])
  const ys = uniqueSorted([...rects.flatMap((r) => [r.y0, r.y1]), ...feet.flat().flatMap((f) => [f.y, f.y + f.h])])
  const nx = xs.length - 1
  const ny = ys.length - 1
  const wallAt = new Int32Array(nx * ny).fill(-1) // the box of masonry a cell is in
  const floorAt = new Int32Array(nx * ny).fill(-1) // the room whose floor a cell is in
  const paint = (cells, x0, x1, y0, y1, value, keepFirst) => {
    for (let i = firstIndexAtLeast(xs, x0); i < nx && xs[i + 1] <= x1 + EPS; i += 1) {
      for (let j = firstIndexAtLeast(ys, y0); j < ny && ys[j + 1] <= y1 + EPS; j += 1) {
        if (!keepFirst || cells[j * nx + i] < 0) cells[j * nx + i] = value
      }
    }
  }
  rects.forEach((r, index) => paint(wallAt, r.x0, r.x1, r.y0, r.y1, index, false))
  feet.forEach((parts, index) => parts.forEach((f) => paint(floorAt, f.x, f.x + f.w, f.y, f.y + f.h, index, true)))

  const lines = planned.map(outlineLines)
  const roofed = planned.map((room) => indoors(room))
  const note = (map, roomId, key, length) => add(entryFor(map, roomId, new Map()), key, length)
  const wallBeside = (i, j) => (i >= 0 && j >= 0 && i < nx && j < ny ? wallAt[j * nx + i] : -1)
  // is there only the outdoors beside this side of a wall cell? (`ni`, `nj` the cell there, if there is one)
  const openBeside = (i, j, ni, nj, side) => {
    if (ni >= 0 && nj >= 0 && ni < nx && nj < ny) {
      const floor = floorAt[nj * nx + ni]
      if (wallAt[nj * nx + ni] >= 0 || (floor >= 0 && roofed[floor])) return false
    }
    // (outdoors, or an open area outdoors, unless a turned or four-sided room lies there: probe a hair beyond the side's middle)
    const [from, to] = side.along
    const middle = (from + to) / 2
    const beyond = side.at + (side.ni < i || side.nj < j ? -0.01 : 0.01)
    const px = side.horizontal ? middle : beyond
    const py = side.horizontal ? beyond : middle
    return !others.some((polygon) => insidePolygon(polygon, px, py))
  }
  // the four sides of a cell: across its left, right, top and bottom, with the cell beside it there
  const sides = (i, j) => [
    { horizontal: false, at: xs[i], along: [ys[j], ys[j + 1]], ni: i - 1, nj: j },
    { horizontal: false, at: xs[i + 1], along: [ys[j], ys[j + 1]], ni: i + 1, nj: j },
    { horizontal: true, at: ys[j], along: [xs[i], xs[i + 1]], ni: i, nj: j - 1 },
    { horizontal: true, at: ys[j + 1], along: [xs[i], xs[i + 1]], ni: i, nj: j + 1 },
  ]
  for (let j = 0; j < ny; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const wall = wallAt[j * nx + i]
      const floor = floorAt[j * nx + i]
      if (wall < 0 && floor >= 0 && roofed[floor]) {
        // floor: a side with masonry beside it is wall you see from this room
        sides(i, j).forEach((side) => {
          if (wallBeside(side.ni, side.nj) < 0) return
          const [from, to] = side.along
          const room = planned[floor]
          note(inside, room.id, wallKeyOf(lines[floor], side.horizontal, side.at, (from + to) / 2) ?? '', to - from)
        })
      } else if (wall >= 0) {
        // masonry: a side with nothing but the outdoors beside it is wall you see from outside
        const beside = new Set() // (the rooms whose floor is next to this cell)
        sides(i, j).forEach((side) => {
          const [from, to] = side.along
          if (side.ni >= 0 && side.nj >= 0 && side.ni < nx && side.nj < ny) {
            const next = side.nj * nx + side.ni
            if (wallAt[next] < 0 && floorAt[next] >= 0 && roofed[floorAt[next]]) beside.add(planned[floorAt[next]].id)
          }
          if (!openBeside(i, j, side.ni, side.nj, side)) return
          note(outside, rects[wall].room.id, rects[wall].key, to - from)
        })
        const cell = (xs[i + 1] - xs[i]) * (ys[j + 1] - ys[j])
        if (beside.size === 0) add(owners[wall], rects[wall].room.id, cell)
        else beside.forEach((id) => add(owners[wall], id, cell / beside.size))
      }
    }
  }
  return { rects, inside, outside, owners }
}

// the corners of a turned or four-sided room's outline pulled in (or out) by `half`: how much shorter (or longer) each wall gets
// -> [{ key, length, inner, outer, enabled, a, b, normal }] with the outline's own length, and the lengths of its inner and outer face
function outlineFaces(room, half) {
  const edges = roomWallEdges(room)
  const n = edges.length
  if (n < 3) return []
  const points = edges.map((e) => e.a)
  const twice = points.reduce((sum, p, i) => sum + (p.x * points[(i + 1) % n].y - points[(i + 1) % n].x * p.y), 0)
  const sign = twice >= 0 ? 1 : -1
  const corner = points.map((p, i) => {
    const before = points[(i + n - 1) % n]
    const after = points[(i + 1) % n]
    const a = { x: p.x - before.x, y: p.y - before.y }
    const b = { x: after.x - p.x, y: after.y - p.y }
    const turn = Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y)
    return Math.tan(Math.max(-MITRE_LIMIT, Math.min(MITRE_LIMIT, sign * turn)) / 2) // (positive where the corner points out)
  })
  return edges.map((edge, i) => {
    const length = Math.hypot(edge.b.x - edge.a.x, edge.b.y - edge.a.y)
    const cut = half * (corner[i] + corner[(i + 1) % n])
    return { ...edge, length, inner: Math.max(0, length - cut), outer: Math.max(0, length + cut) }
  })
}

// ---- the openings

// the height of the hole a door or window leaves in a wall, and its area (in a wall set lower than the rest it goes no higher than the wall)
const doorArea = (door, wallHeight = WALL_HEIGHT) => door.width * Math.min(STANDARD_DOOR_HEIGHT, wallHeight)
function windowArea(win, wallHeight = WALL_HEIGHT) {
  const sill = win.sill ?? DEFAULT_SILL
  const top = Math.min(wallHeight, sill + Math.min(win.height ?? 1.2, WALL_HEIGHT))
  return win.width * Math.max(0, top - sill)
}

// a room's own doors and windows (not those of its partitions): [{ wall, area, width, outdoors }]. A doorway two rooms share is listed by both,
// so each room takes it out of its own face of the wall; it only faces the outdoors when no room is on its other side.
function openingsOf(room, rooms) {
  return [
    ...(room.doors ?? []).map((door) => ({ ...door, area: doorArea(door, boundaryHeight(room, door.wall)) })),
    ...(room.windows ?? []).map((win) => ({ ...win, area: windowArea(win, boundaryHeight(room, win.wall)) })),
  ].map((item) => ({ wall: item.wall, area: item.area, outdoors: !partnerFor(rooms, room, item.wall, item.offset ?? 0.5, item.width) }))
}

const colourOf = (room, key) => hexOf(room.wallColors?.[key]) || hexOf(room.wallColor) || '#ffffff'
const outsideOf = (room, key) => hexOf(room.outsideColors?.[key]) || hexOf(room.exteriorColor) || colourOf(room, '')

// ---- the figures, floor by floor and room by room

// -> { classes: Map(thickness in mm -> { thickness, footprint, deficit }) (`deficit`: how much less than full-height walls the lower ones add up to, in cubic metres), inside: Map(colour -> { area, rooms }), outside: Map(colour -> { area, rooms }),
//      byRoom: Map(roomId -> { paintInside, paintOutside, wallArea, wallVolume }) the same figures room by room (they add up to the whole's),
//      papered: { faces, area } the wall faces that have a wallpaper, and how much wall that is: they are not painted, so they are in none of the paint figures }
function wallFigures(rooms) {
  const plan = getWallPlan(rooms)
  const classes = new Map()
  const inside = new Map()
  const outside = new Map()
  const byRoom = new Map()
  const papered = { faces: 0, area: 0 }
  const mine = (id) => entryFor(byRoom, id, { paintInside: 0, paintOutside: 0, wallArea: 0, wallVolume: 0 })
  // a face with a wallpaper has no paint on it: it is counted as papered instead
  const grow = (map, colour, amount, room, field, paper = null) => {
    if (amount <= EPS) return
    if (paper) {
      papered.faces += 1
      papered.area += amount
      return
    }
    const entry = entryFor(map, colour, { area: 0, rooms: [] })
    entry.area += amount
    if (!entry.rooms.includes(room)) entry.rooms.push(room)
    mine(room.id)[field] += amount
  }
  // `owners` is [[roomId, share]] (the shares make 1): whose masonry this is, in the room-by-room count
  const grown = (thickness, footprintArea, height, owners) => {
    const mm = Math.round(thickness * 1000)
    const entry = entryFor(classes, mm, { thickness: mm / 1000, footprint: 0, deficit: 0 })
    entry.footprint += footprintArea
    entry.deficit += footprintArea * (WALL_HEIGHT - height) // (a wall set lower is counted at its own height)
    owners.forEach(([id, share]) => {
      const own = mine(id)
      own.wallVolume += footprintArea * share * height
      own.wallArea += (footprintArea * share * height) / entry.thickness // (one face: length times height)
    })
  }

  for (let level = 0; level < levelCount(rooms); level += 1) {
    const onFloor = roomsOnLevel(rooms, level)
    const planned = onFloor.filter(isPlannable)
    const indoors = indoorsOf(onFloor)
    const others = onFloor.filter((room) => !isPlannable(room) && indoors(room)).map((room) => roomWallEdges(room).map((edge) => edge.a))
    const walls = plannedWalls(planned, plan, indoors, others)
    walls.rects.forEach((r, index) => {
      const total = [...walls.owners[index].values()].reduce((sum, area) => sum + area, 0)
      const owners = total > EPS ? [...walls.owners[index]].map(([id, area]) => [id, area / total]) : [[r.room.id, 1]]
      grown(r.thickness, (r.x1 - r.x0) * (r.y1 - r.y0), boundaryHeight(r.room, r.key), owners)
    })

    onFloor.forEach((room) => {
      const openings = openingsOf(room, rooms)
      // what the room's walls look like from inside, and from outside: length of each wall's face
      let faces
      let outer
      if (isPlannable(room)) {
        faces = walls.inside.get(room.id) ?? new Map()
        outer = walls.outside.get(room.id) ?? new Map()
      } else {
        faces = new Map()
        outer = new Map()
        const half = outerThickness(room) / 2
        outlineFaces(room, half).forEach((edge) => {
          if (!edge.enabled) return
          const line = { a: edge.a, b: edge.b, inward: edge.normal }
          // where a neighbour's wall lies flush against this one it is built once: all of it by a plain room (whose wall stands on the line), half
          // each by a room built like this one
          const meets = sharedStretches(room, onFloor, line)
          const built = meets.reduce((sum, m) => sum + (m.s1 - m.s0) * (m.planned ? 1 : 0.5), 0)
          grown(outerThickness(room), Math.max(0, edge.length - built) * outerThickness(room), boundaryHeight(room, edge.key), [[room.id, 1]])
          add(faces, edge.key, edge.inner)
          const beside = innerStretches(room, onFloor, line, indoors).reduce((sum, [s0, s1]) => sum + (s1 - s0), 0)
          add(outer, edge.key, beside >= edge.length - 0.05 ? 0 : Math.max(0, edge.outer - beside)) // (a wall wholly between rooms has no outside face, whatever its corners add)
        })
      }
      const taken = (key, wantOutdoors) => openings.filter((o) => o.wall === key && (!wantOutdoors || o.outdoors)).reduce((sum, o) => sum + o.area, 0)

      faces.forEach((length, key) => grow(inside, colourOf(room, key), Math.max(0, length * boundaryHeight(room, key) - taken(key, false)), room, 'paintInside', boundaryPaper(room, key, 'inside')))
      outer.forEach((length, key) => grow(outside, outsideOf(room, key), Math.max(0, length * boundaryHeight(room, key) - taken(key, true)), room, 'paintOutside', boundaryPaper(room, key, 'outside')))

      // the walls drawn inside the room: two faces each, and they are masonry too
      ;(room.interiorWalls ?? []).forEach((wall) => {
        const length = Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1)
        const height = interiorHeight(wall)
        grown(partitionThickness(wall), length * partitionThickness(wall), height, [[room.id, 1]])
        const holes = [...(wall.doors ?? []).map((door) => doorArea(door, height)), ...(wall.windows ?? []).map((win) => windowArea(win, height))].reduce((sum, a) => sum + a, 0)
        const face = Math.max(0, length * height - holes)
        grow(inside, hexOf(wall.frontColor) || hexOf(wall.color) || colourOf(room, ''), face, room, 'paintInside', interiorPaper(wall, 'front'))
        grow(inside, hexOf(wall.backColor) || hexOf(wall.color) || colourOf(room, ''), face, room, 'paintInside', interiorPaper(wall, 'back'))
      })
    })
  }
  return { classes, inside, outside, byRoom, papered }
}

// the brickwork and the paint room by room: Map(roomId -> { paintInside, paintOutside, wallArea, wallVolume }) in square and cubic metres.
// A wall between two rooms is split half and half between them; an outside wall is its room's. They add up to the totals of planQuantities.
export const wallsByRoom = (rooms) => wallFigures(rooms).byRoom

// ---- rows

// one line of a list. `group` is a sub-heading inside its section; `raw` is the quantity in metres, square metres or cubic metres
function row(measure, raw, unit, fields) {
  const qty = inUnit(measure, raw, unit)
  const text = quantityText(measure, qty, unit)
  return { group: '', size: '', colour: '', detail: '', ...fields, measure, raw, qty, qtyText: text, unit: unitText(measure, unit), shown: `${text} ${measure === 'count' && qty === 1 ? 'pc' : unitText(measure, unit)}` }
}

function floorRows(rooms, unit, areas) {
  const carpetOf = new Map(areas.floors.flatMap((floor) => floor.rooms.map((r) => [r.id, r.carpet])))
  const groups = new Map()
  rooms.forEach((room) => {
    const material = FLOOR_MATERIALS.find((m) => m.key === (room.floorMaterial ?? 'plain')) ?? FLOOR_MATERIALS[0]
    const colour = hexOf(room.floorColor)
    const key = `${material.key}|${colour}`
    const group = entryFor(groups, key, { material, colour, rooms: [], area: 0 })
    group.rooms.push(room)
    group.area += carpetOf.get(room.id) ?? 0
  })
  return [...groups.values()]
    .sort((a, b) => b.area - a.area)
    .map((g) => {
      const named = noteText(noteInRooms(g.rooms, g.colour)) // (the name of the finish or colour, if one was written)
      return row('area', g.area, unit, { item: floorItemName(g.material), colour: g.colour, detail: `${named ? `${named} \u00b7 ` : ''}${whereText(g.rooms, rooms)}` })
    })
}

function wallRows(classes, unit) {
  const rows = []
  ;[...classes.values()]
    .filter((c) => c.footprint > EPS)
    .sort((a, b) => b.thickness - a.thickness)
    .forEach(({ thickness, footprint: base, deficit }) => {
      const length = base / thickness
      const group = `Walls ${thicknessBoth(thickness)} thick`
      const lower = deficit > EPS // (some of these walls are set lower than the rest)
      rows.push(row('length', length, unit, { group, item: 'Length of wall', detail: 'along the middle of the wall: outside walls and walls between rooms' }))
      rows.push(row('area', length * WALL_HEIGHT - deficit / thickness, unit, { group, item: 'Wall area, one face', detail: `${lower ? 'up to ' : ''}${dim(WALL_HEIGHT, unit)} ${LENGTH_UNIT[unit]} high${lower ? ', walls set lower at their own height' : ''}, before doors and windows are taken out` }))
      rows.push(row('volume', base * WALL_HEIGHT - deficit, unit, { group, item: 'Brick or block work', detail: 'the space the walls take up' }))
    })
  return rows
}

// a note for rooms whose walls have a finish in 3D (brick, tiles...): which, and where. It is a drawn pattern, not a product, and the area is what
// there is to cover whatever goes on it, so the figure is left as it is. '' when none of these rooms has one.
function finishNote(list, side, rooms) {
  const names = [...new Set(list.map((room) => roomFinish(room, side)?.name).filter(Boolean))]
  if (names.length === 0) return ''
  const where = names.map((name) => `${name} (${whereText(list.filter((room) => roomFinish(room, side)?.name === name), rooms)})`).join(', ')
  return ` \u00b7 Wall finish shown in 3D: ${where}. Not paint: the area is the same, but ask your supplier for the real material.`
}

// the same for the paint finish (glossy, sand...): it is still paint, so no figure changes, but the tin is not the usual one. '' when none of these rooms has one.
function paintFinishNote(list, side, rooms) {
  const names = [...new Set(list.filter((room) => !roomFinish(room, side)).map((room) => roomPaint(room, side)?.name).filter(Boolean))]
  if (names.length === 0) return ''
  const where = names.map((name) => `${name} (${whereText(list.filter((room) => !roomFinish(room, side) && roomPaint(room, side)?.name === name), rooms)})`).join(', ')
  return ` \u00b7 Paint finish shown in 3D: ${where}. Ask your supplier for that finish.`
}

// what the paint list says about the wall faces that have a wallpaper in 3D: they are left out, and no price or amount of wallpaper is worked out. '' when none has one.
function paperNote({ faces, area }, unit) {
  if (faces === 0) return ''
  return ` ${faces === 1 ? 'One wall face has a wallpaper' : `${faces} wall faces have a wallpaper`} in 3D (about ${quantityText('area', inUnit('area', area, unit), unit)} ${unitText('area', unit)}), so ${faces === 1 ? 'it is' : 'they are'} not counted as paint. The plan does not know how much wallpaper to buy: ask your supplier.`
}

function paintRows(figures, unit, rooms, title, side) {
  return [...figures.entries()]
    .sort((a, b) => b[1].area - a[1].area)
    .map(([colour, entry]) => {
      const named = noteText(noteInRooms(entry.rooms, colour)) // (the name and code written for this colour, if any)
      return row('area', entry.area, unit, { item: title, colour, detail: `${named ? `${named} \u00b7 ` : ''}${whereText(entry.rooms, rooms)}${finishNote(entry.rooms, side, rooms)}${paintFinishNote(entry.rooms, side, rooms)}` })
    })
}

// door or window rows: one for each kind and size, counted
function openingRows(rooms, kind, unit) {
  const groups = new Map()
  rooms.forEach((room) => {
    const list = kind === 'door' ? ownedDoors(room, rooms) : ownedWindows(room, rooms)
    const partitions = (room.interiorWalls ?? []).flatMap((wall) => (kind === 'door' ? (wall.doors ?? []) : (wall.windows ?? [])))
    ;[...list, ...partitions].forEach((item) => {
      const height = kind === 'door' ? STANDARD_DOOR_HEIGHT : (item.height ?? 1.2)
      const sill = kind === 'window' ? (item.sill ?? DEFAULT_SILL) : null
      const name = presetLabel(kind === 'door' ? DOOR_PRESETS : WINDOW_PRESETS, item) ?? (kind === 'door' ? 'Door' : 'Window')
      const key = [name, cm(item.width), cm(height), sill === null ? '' : cm(sill)].join('|')
      entryFor(groups, key, { name, width: item.width, height, sill, doorless: kind === 'door' && isDoorless(item), rooms: [] }).rooms.push(room)
    })
  })
  return [...groups.values()]
    .sort((a, b) => b.rooms.length - a.rooms.length || a.name.localeCompare(b.name))
    .map((g) =>
      row('count', g.rooms.length, unit, {
        item: g.name,
        size: `${sizeText([g.width, g.height], unit)} (wide × high)${g.sill === null ? '' : `, sill ${dim(g.sill, unit)} ${LENGTH_UNIT[unit]} up`}`,
        detail: `${g.doorless ? 'an opening with no door in it. ' : ''}${whereText(g.rooms, rooms)}`.trim(),
      })
    )
}

const TURN_WORDS = {
  left: 'L-shaped, turning left',
  right: 'L-shaped, turning right',
  'u-left': 'U-shaped, turning left',
  'u-right': 'U-shaped, turning right',
  'spiral-left': 'spiral',
  'spiral-right': 'spiral',
  'winder-left': 'L-shaped with winders, turning left',
  'winder-right': 'L-shaped with winders, turning right',
  'half-winder-left': 'U-shaped with winders, turning left',
  'half-winder-right': 'U-shaped with winders, turning right',
}

function stairRows(rooms, unit) {
  const groups = new Map()
  rooms.forEach((room) =>
    (room.stairs ?? []).forEach((stair) => {
      const turn = stairTurn(stair)
      const { w, h } = stairSize(stair)
      const key = [turn ?? 'straight', cm(stair.width), cm(stair.length), cm(w), cm(h)].join('|')
      entryFor(groups, key, { stair, turn, w, h, rooms: [] }).rooms.push(room)
    })
  )
  return [...groups.values()].map((g) =>
    row('count', g.rooms.length, unit, {
      item: `Staircase, ${g.turn ? TURN_WORDS[g.turn] : 'straight'}`,
      size: `${dim(g.stair.width, unit)} ${LENGTH_UNIT[unit]} wide, ${dim(g.w, unit)} × ${dim(g.h, unit)} ${LENGTH_UNIT[unit]} on the plan, ${STAIR_STEPS} steps up ${dim(STOREY_HEIGHT, unit)} ${LENGTH_UNIT[unit]}`,
      detail: whereText(g.rooms, rooms),
    })
  )
}

// the columns: how many of each kind (square or round, and how big), with the rooms they are in; no rows for a plan with none
function columnRows(rooms, unit) {
  const groups = new Map()
  rooms.forEach((room) =>
    (room.columns ?? []).forEach((column) => {
      const size = columnSize(column)
      const key = `${isRoundColumn(column) ? 'round' : 'square'}|${cm(size)}`
      entryFor(groups, key, { round: isRoundColumn(column), size, rooms: [] }).rooms.push(room)
    })
  )
  return [...groups.values()].map((g) =>
    row('count', g.rooms.length, unit, {
      item: `Column, ${g.round ? 'round' : 'square'}`,
      size: `${dim(g.size, unit)} ${g.round ? '' : `× ${dim(g.size, unit)} `}${LENGTH_UNIT[unit]} ${g.round ? 'across' : 'on the plan'}, ${dim(WALL_HEIGHT, unit)} ${LENGTH_UNIT[unit]} high`,
      detail: whereText(g.rooms, rooms),
    })
  )
}

// the beams: for each section (width × depth), how many there are and how long they are all together, with the rooms they are in; no rows for a plan with none
function beamRows(rooms, unit) {
  const groups = new Map()
  rooms.forEach((room) =>
    (room.beams ?? []).forEach((beam) => {
      const width = beamWidth(beam)
      const depth = beamDepth(beam)
      const key = `${cm(width)}|${cm(depth)}`
      const group = entryFor(groups, key, { width, depth, length: 0, rooms: [] })
      group.length += beamLength(beam)
      group.rooms.push(room)
    })
  )
  return [...groups.values()]
    .sort((a, b) => a.width - b.width || a.depth - b.depth)
    .flatMap((g) => {
      const group = `Beams ${sizeText([g.width, g.depth], unit)}`
      return [
        row('count', g.rooms.length, unit, { group, item: 'Beam', size: `${sizeText([g.width, g.depth], unit)} (wide × deep), hanging from the ceiling`, detail: whereText(g.rooms, rooms) }),
        row('length', g.length, unit, { group, item: 'Length of beam', detail: 'end to end, added up for beams of this size' }),
      ]
    })
}

const OTHER_GROUP = 'Other'
const CATEGORY_ORDER = [...FURNITURE_CATEGORIES, OTHER_GROUP]

function furnitureRows(rooms, unit) {
  const groups = new Map()
  rooms.forEach((room) =>
    (room.furniture ?? []).forEach((piece) => {
      const kind = furnitureKind(piece.type)
      const item = (typeof piece.label === 'string' && piece.label.trim()) || kind?.label || 'Piece of furniture'
      const category = kind?.category ?? OTHER_GROUP
      const colour = hexOf(piece.color) || hexOf(kind?.color)
      const key = [category, item, cm(piece.width), cm(piece.depth), cm(piece.height), colour].join('|')
      entryFor(groups, key, { category, item, piece, colour, rooms: [] }).rooms.push(room)
    })
  )
  const pictures = new Map()
  const hung = (list, room) =>
    list.forEach((picture) => {
      const key = `${cm(picture.width)}|${cm(picture.height)}`
      entryFor(pictures, key, { picture, rooms: [] }).rooms.push(room)
    })
  rooms.forEach((room) => {
    hung(room.pictures ?? [], room)
    ;(room.interiorWalls ?? []).forEach((wall) => hung(wall.pictures ?? [], room))
  })
  return [
    ...[...groups.values()]
      .sort((a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) || a.item.localeCompare(b.item) || b.piece.width - a.piece.width)
      .map((g) => row('count', g.rooms.length, unit, { group: g.category, item: g.item, size: sizeText([g.piece.width, g.piece.depth, g.piece.height], unit), colour: g.colour, detail: whereText(g.rooms, rooms) })),
    ...[...pictures.values()].map((g) => row('count', g.rooms.length, unit, { group: 'Pictures on the walls', item: 'Picture', size: sizeText([g.picture.width, g.picture.height], unit), detail: whereText(g.rooms, rooms) })),
  ]
}

// ---- the whole list

export const SECTION_TITLES = {
  floors: 'Floors',
  walls: 'Walls',
  paint: 'Paint',
  doors: 'Doors',
  windows: 'Windows',
  stairs: 'Stairs',
  columns: 'Columns',
  beams: 'Beams',
  furniture: 'Furniture and fittings',
}

// "Lengths are in ft, areas in sq ft and volumes in cu ft." for a plan shown in `unit`
export const unitsSentence = (unit) => `Lengths are in ${unitText('length', unit)}, areas in ${unitText('area', unit)} and volumes in ${unitText('volume', unit)}.`

// the plain words that go with every list: on the page, in the dialog and on the printout
export const QUANTITY_NOTES = [
  'Counted from your plan. Check every figure on site before you order anything or ask anyone for a price.',
  'There are no prices here: they differ from town to town and shop to shop, so the Price column is left empty for you to fill in.',
  'These are exactly what the drawing needs, with nothing added for waste, cutting or breakage. Order a little extra: 5 to 10 per cent is usual for tiles, planks and paint, and your supplier can say how much.',
  'Not counted: foundations and the roof, plumbing and wiring, plaster, ceilings, skirting, door and window frames, and anything the plan does not show.',
]

// -> { unit, empty, sections: [{ key, title, note, empty, rows }], totals, notes } for the plan, with quantities in `unit` (the paint section also has
// `wallpaper`, the number of wall faces left out of it because they have a wallpaper).
// `totals` are the figures the lists add up to, in metres and square metres (for checking them against the Area card).
export function planQuantities(rooms, unit = 'ft') {
  if (rooms.length === 0) return { unit, empty: true, sections: [], totals: null, notes: QUANTITY_NOTES }
  const areas = houseAreas(rooms)
  const { classes, inside, outside, papered } = wallFigures(rooms)
  const sum = (entries, pick) => [...entries].reduce((total, entry) => total + pick(entry), 0)
  const wallRowsList = wallRows(classes, unit)
  const walls = [...classes.values()]
  const anyLowered = rooms.some((room) => Object.keys(room.wallHeights ?? {}).some((key) => isLowered(boundaryHeight(room, key))) || (room.interiorWalls ?? []).some((wall) => isLowered(interiorHeight(wall))))
  const several = levelCount(rooms) > 1
  const furniture = furnitureRows(rooms, unit)
  const doors = openingRows(rooms, 'door', unit)
  const windows = openingRows(rooms, 'window', unit)
  const stairs = stairRows(rooms, unit)
  const columns = columnRows(rooms, unit)
  const beams = beamRows(rooms, unit)
  const insidePaint = paintRows(inside, unit, rooms, 'Inside walls', 'inside')
  const outsidePaint = paintRows(outside, unit, rooms, 'Outside walls', 'outside')

  const section = (key, note, empty, rows, extra = {}) => ({ key, title: SECTION_TITLES[key], note, empty, rows, ...extra })
  const sections = [
    section(
      'floors',
      `The floor to cover in each room, inside the walls${several ? ', every floor of the house' : ''}. It adds up to the carpet area on the Area card: ${quantityText('area', inUnit('area', areas.carpet, unit), unit)} ${unitText('area', unit)}.`,
      '',
      floorRows(rooms, unit, areas)
    ),
    section(
      'walls',
      `The brick or block walls the plan draws, outside and between rooms, and the walls drawn inside rooms, ${dim(WALL_HEIGHT, unit)} ${LENGTH_UNIT[unit]} high${anyLowered ? ' (a wall you set lower is counted at its own height)' : ''}. Each wall between two rooms is counted once. Doors and windows are not taken out here.`,
      'There are no walls on the plan: every room is open.',
      wallRowsList
    ),
    // (`wallpaper`: how many wall faces have one in 3D and so are left out of the paint, for the dialog's one short line about it)
    section('paint', `The wall you can see, with the doors and windows taken out, for each colour the rooms are set to. Ceilings are not included.${paperNote(papered, unit)}`, 'There is no wall to paint yet.', [...insidePaint, ...outsidePaint], { wallpaper: papered.faces }),
    section(
      'doors',
      `How many of each. Every door is ${dim(STANDARD_DOOR_HEIGHT, unit)} ${LENGTH_UNIT[unit]} high, because the plan has no door height of its own.`,
      'There are no doors on the plan yet. Select a room and add one from its Doors list.',
      doors
    ),
    section('windows', 'How many of each, with how high the bottom of each is above the floor.', 'There are no windows on the plan yet. Select a room and add one from its Windows list.', windows),
    section('stairs', 'Each staircase that climbs to the floor above.', 'There are no stairs on the plan.', stairs),
    // columns have a section only when the plan has some, so a plan without any is listed exactly as before
    ...(columns.length > 0
      ? [section('columns', 'Each column marked on the plan, floor to ceiling. What it is made of, and what it carries, is for your architect or structural engineer to say.', '', columns)]
      : []),
    // and so have beams
    ...(beams.length > 0
      ? [section('beams', 'Each beam marked on the plan, hung under the ceiling, counted by its size (width × deep) with the length of each size added up. What it is made of, and what it carries, is for your architect or structural engineer to say.', '', beams)]
      : []),
    section(
      'furniture',
      'Every piece you have placed, by kind and size (width × depth × height), with the rooms it is in.',
      'No furniture is placed yet. Select a room and add pieces from its Furniture list: they will be listed here.',
      furniture
    ),
  ]

  const footprint = sum(classes.values(), (c) => c.footprint)
  return {
    unit,
    empty: false,
    sections,
    notes: QUANTITY_NOTES,
    totals: {
      floorArea: areas.carpet,
      wallFootprint: footprint,
      wallLength: sum(walls, (c) => c.footprint / c.thickness),
      wallArea: sum(walls, (c) => (c.footprint / c.thickness) * WALL_HEIGHT - c.deficit / c.thickness),
      wallVolume: footprint * WALL_HEIGHT - sum(walls, (c) => c.deficit),
      paintInside: sum(inside.values(), (p) => p.area),
      paintOutside: sum(outside.values(), (p) => p.area),
      doors: sum(doors, (r) => r.raw),
      windows: sum(windows, (r) => r.raw),
      stairs: sum(stairs, (r) => r.raw),
      columns: sum(columns, (r) => r.raw),
      beams: sum(beams.filter((r) => r.measure === 'count'), (r) => r.raw),
      beamLength: sum(beams.filter((r) => r.measure === 'length'), (r) => r.raw),
      furniture: sum(furniture.filter((r) => r.group !== 'Pictures on the walls'), (r) => r.raw),
    },
  }
}

// the rows of every section, flat, each with the title of its section: what a spreadsheet wants
export const allRows = (bill) => bill.sections.flatMap((section) => section.rows.map((r) => ({ ...r, section: section.title })))
