// What the tests of flipping and copying rooms share (not a test itself, and nothing in the app uses it): rooms with every field a room can
// have filled in, and a way to find out where everything in a room really is on the plan, using the app's own geometry (the wall layout that
// the 2D and 3D views draw from, the same openingRange they use for doors and windows, the stairs' own parts), so that a flip can be
// checked against where things are and not against how the numbers were written.
import { getRoomWorldPolygon } from './quadGeometry'
import { doorAxis } from './sharedDoors'
import { roomPointToHouse, roomVectorToHouse, roomWallEdges } from './sharedWalls'
import { STAIR_DIRECTIONS, STAIR_TURNS, stairHeading, stairParts } from './stairs'
import { openingRange } from './wallPlan2d'

export const PICTURE_SRC = 'data:image/png;base64,iVBORw0KGgo='

// a wallpaper, its photo told apart from the others by its last letters
export const paper = (mode, size, tail) => ({ src: `data:image/png;base64,iVBORw0KGgo${tail}`, mode, size })
const paperTag = (value) => (value ? `${value.mode}/${value.size}/${value.src.slice(-4)}` : null)
// the room with wallpaper on some faces of its own walls and on both sides of the wall inside it that has paint on both (a plan holds only ten
// wallpapers, so the rooms the copy tests make many of do not have any: the tests of a flip and a mirror do)
export const papered = (room) => ({
  ...room,
  wallPapers: { 'top:inside': paper('fill', 0.6, 'AAAA'), 'left:outside': paper('tile', 0.8, 'BBBB'), 'bottom:inside': paper('tile', 1.2, 'CCCC') },
  interiorWalls: (room.interiorWalls ?? []).map((wall) => (wall.backColor ? { ...wall, papers: { front: paper('fill', 0.6, 'DDDD'), back: paper('tile', 0.4, 'EEEE') } } : wall)),
})

export const deepFreeze = (value) => {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value)
    Object.values(value).forEach(deepFreeze)
  }
  return value
}

// the room with the id of everything in it written as "<room id>:<id>", so two rooms made from the same pattern have no id in common
const prefixIds = (room) => {
  const walk = (value) => {
    if (Array.isArray(value)) return value.map(walk)
    if (value !== null && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, key === 'id' ? `${room.id}:${inner}` : walk(inner)]))
    return value
  }
  const { id, ...rest } = room
  return { id, ...walk(rest) }
}

const ALL_WALLS = { top: true, bottom: true, left: true, right: true }
const picture = (id, wall, offset) => ({ id, wall, offset, width: 0.6, height: 0.4, bottom: 1.2, src: PICTURE_SRC })
const piece = (id, type, label, x, y, width, depth, height, color, rotation) => ({ id, type, label, x, y, width, depth, height, color, rotation })

// every kind of stair the app has, in each of the four directions: a straight one, the two L-shaped, the two U-shaped, the two spirals, and
// the two L-shaped and two U-shaped with winders
export const STAIR_SHAPES = [null, ...STAIR_TURNS]
export function stairGallery(prefix = 'st') {
  return STAIR_SHAPES.flatMap((turn, i) =>
    STAIR_DIRECTIONS.map((direction, j) => ({ id: `${prefix}-${turn ?? 'straight'}-${direction}`, x: 1 + j * 9, y: 1 + i * 8, width: 1, length: 3, direction, ...(turn ? { turn } : {}) }))
  )
}

// a big plain room with the whole gallery of stairs in it, and one more standing outside it
export function stairRoom(extra = {}) {
  return prefixIds({
    id: 'stair-room',
    name: 'Stairs',
    shape: 'rect',
    x: 4,
    y: 2,
    width: 40,
    height: 100, // (a row of 8 m for each shape)
    wallColor: '#ffffff',
    floorColor: '#d4c5a9',
    walls: { ...ALL_WALLS },
    wallColors: {},
    doors: [],
    windows: [],
    pictures: [],
    interiorWalls: [],
    furniture: [],
    stairs: [...stairGallery(), { id: 'st-outside', x: -4.5, y: 3.5, width: 1.2, length: 4.5, direction: 'e', turn: 'u-left' }],
    ...extra,
  })
}

// A plain (rectangular) room with everything in it: a door on every wall opening both ways, windows, pictures, walls inside the room with
// openings of their own, furniture turned every which way and standing outside the room, stairs, columns, beams, walls that are lower or
// marked load-bearing, and every other field a room can have. 7 m wide and 5 m tall.
const rawRich = () => ({
  id: 'rich',
  name: 'Bedroom 1',
  shape: 'rect',
  x: 2,
  y: 3,
  width: 7,
  height: 5,
  rotation: 0,
  level: 1,
  wallColor: '#f5f0eb',
  floorColor: '#c8a882',
  floorMaterial: 'wood',
  walls: { ...ALL_WALLS },
  wallColors: { top: '#112233', left: '#445566', bottom: '#778899' },
  outsideColors: { top: '#aa1100', right: '#0044aa', bottom: '#119933' },
  wallHeights: { bottom: 1.2, right: 0.9 },
  loadBearing: { top: true, right: true },
  colourNames: { '#112233': { name: 'Navy', code: 'N-7' } },
  wallFinish: 'brick',
  outerFinish: 'stone',
  exteriorColor: '#abcdef',
  wallThickness: 0.23,
  innerWallThickness: 0.115,
  locked: true,
  doors: [
    { id: 'd-top-1', wall: 'top', offset: 0.3, width: 0.9 },
    { id: 'd-top-2', wall: 'top', offset: 0.8, width: 0.9, flip: true, preset: 'bedroom' },
    { id: 'd-bottom-1', wall: 'bottom', offset: 0.25, width: 1, flip: true },
    { id: 'd-bottom-2', wall: 'bottom', offset: 0.7, width: 0.75, preset: 'toilet' },
    { id: 'd-left-1', wall: 'left', offset: 0.2, width: 0.9 },
    { id: 'd-left-2', wall: 'left', offset: 0.7, width: 0.9, flip: true },
    { id: 'd-right-1', wall: 'right', offset: 0.35, width: 1.2, preset: 'open' },
    { id: 'd-right-2', wall: 'right', offset: 0.8, width: 0.9 },
  ],
  windows: [
    { id: 'w-top', wall: 'top', offset: 0.55, width: 1.2, height: 1.2, sill: 0.9, preset: 'standard' },
    { id: 'w-bottom', wall: 'bottom', offset: 0.45, width: 1.2, height: 1.2 },
    { id: 'w-left', wall: 'left', offset: 0.45, width: 1.2, height: 1.2, sill: 0 },
    { id: 'w-right', wall: 'right', offset: 0.57, width: 1.2, height: 1.2, sill: 0.9, preset: 'standard' },
  ],
  pictures: [picture('p-top', 'top', 0.1), picture('p-bottom', 'bottom', 0.9), picture('p-left', 'left', 0.15), picture('p-right', 'right', 0.62)],
  interiorWalls: [
    {
      id: 'iw-1',
      x1: 3.5,
      y1: 0.5,
      x2: 3.5,
      y2: 3,
      thickness: 0.115,
      loadBearing: true,
      color: '#aabbcc',
      height: 1.2,
      doors: [{ id: 'iw-1-door', offset: 0.4, width: 0.9, flip: true }],
      windows: [{ id: 'iw-1-window', offset: 0.8, width: 0.6, height: 1 }],
      pictures: [{ id: 'iw-1-picture', offset: 0.55, width: 0.5, height: 0.4, bottom: 1.2, src: PICTURE_SRC }],
    },
    {
      id: 'iw-2',
      x1: 0.5,
      y1: 3.5,
      x2: 2.5,
      y2: 4.25,
      thickness: 0.1,
      frontColor: '#cc2222',
      backColor: '#2222cc',
      doors: [{ id: 'iw-2-door', offset: 0.5, width: 0.8 }],
      windows: [],
      pictures: [],
    },
  ],
  furniture: [
    piece('f-bed', 'bed', 'Bed', 0.5, 0.4, 1.6, 2, 0.6, '#8ecae6', 0),
    piece('f-sofa', 'sofa', 'Sofa', 3.9, 2.3, 2, 0.9, 0.8, '#c77dff', 90),
    piece('f-table', 'table', 'Table', 4.4, 3.4, 1.2, 0.8, 0.75, '#dda15e', 22.5),
    piece('f-chair', 'chair', 'Chair', 1.2, 3.1, 0.5, 0.5, 0.9, '#606c38', 135),
    piece('f-wardrobe', 'wardrobe', 'Wardrobe', 5.3, 0.3, 1.2, 0.6, 2, '#6d6875', 270),
    piece('f-car', 'car', 'Car', 7.8, 1, 4.4, 1.8, 1.5, '#6c8ead', 180),
    piece('f-tree', 'tree', 'Tree', -4.2, -2.1, 3, 3, 4.5, '#5b8e4c', 0),
  ],
  stairs: [
    { id: 's-straight', x: 2.4, y: 0.3, width: 1, length: 2.5, direction: 'e' },
    { id: 's-l', x: 0.3, y: 2.2, width: 0.9, length: 2.2, direction: 's', turn: 'left' },
    { id: 's-u', x: 5.2, y: 3, width: 0.8, length: 1.6, direction: 'w', turn: 'u-right' },
    { id: 's-spiral', x: 5.6, y: 1.2, width: 0.9, length: 3, direction: 'n', turn: 'spiral-left' },
    { id: 's-outside', x: -3.2, y: 5.4, width: 1, length: 3, direction: 'n' },
  ],
  columns: [
    { id: 'c-1', x: 1, y: 1 },
    { id: 'c-2', x: 5.2, y: 3.3, size: 0.45, round: true },
  ],
  beams: [
    { id: 'b-1', x1: 0.5, y1: 1.5, x2: 5.5, y2: 1.5, width: 0.23, depth: 0.3 },
    { id: 'b-2', x1: 1, y1: 0.5, x2: 3.5, y2: 4, width: 0.3, depth: 0.45 },
  ],
})

export const richRect = (extra = {}) => prefixIds({ ...rawRich(), ...extra })

// the same, in a four-sided room whose corners are not square
export const richQuad = (extra = {}) =>
  prefixIds({
    ...rawRich(),
    id: 'rich-quad',
    name: 'Study',
    shape: 'quad',
    x: -12,
    y: 6,
    width: 8,
    height: 6,
    corners: { tl: { x: 0.8, y: 0 }, tr: { x: 8, y: 0.6 }, br: { x: 7.2, y: 6 }, bl: { x: 0, y: 5.4 } },
    ...extra,
  })

// the same again in an L-shaped room: 9 m wide and 7 m tall with a notch 3 m wide and 2.5 m tall missing from its top right, a door, a window and
// a picture on each of its six walls (the walls inside it and the pieces in it are the same, put where they stand inside the L)
const L_WALLS = ['top', 'notchV', 'notchH', 'right', 'bottom', 'left']
export const richL = (extra = {}) => {
  const base = rawRich()
  const room = {
    ...base,
    id: 'rich-l',
    name: 'Hall',
    shape: 'L',
    x: 2,
    y: 3,
    width: 9,
    height: 7,
    notchWidth: 3,
    notchHeight: 2.5,
    walls: Object.fromEntries(L_WALLS.map((key) => [key, true])),
    wallColors: { top: '#112233', left: '#445566', bottom: '#778899', notchV: '#334455' },
    outsideColors: { top: '#aa1100', right: '#0044aa', bottom: '#119933', notchH: '#9933aa' },
    wallHeights: { bottom: 1.2, right: 0.9, notchV: 1.1 },
    loadBearing: { top: true, right: true, notchH: true },
    // (the right wall is only 4.5 m long here, so the openings on it are moved to keep clear of one another)
    doors: [
      ...base.doors.map((door) => (door.id === 'd-right-2' ? { ...door, offset: 0.85 } : door)),
      { id: 'd-notchV', wall: 'notchV', offset: 0.7, width: 0.9, flip: true },
      { id: 'd-notchH', wall: 'notchH', offset: 0.65, width: 0.8 },
    ],
    windows: [
      ...base.windows.map((win) => (win.id === 'w-right' ? { ...win, offset: 0.6, width: 1 } : win)),
      { id: 'w-notchV', wall: 'notchV', offset: 0.3, width: 0.8, height: 1.2 },
      { id: 'w-notchH', wall: 'notchH', offset: 0.35, width: 1, height: 1.2, sill: 0.9 },
    ],
    pictures: [...base.pictures, picture('p-notchV', 'notchV', 0.3), picture('p-notchH', 'notchH', 0.8)],
    furniture: base.furniture.map((item) => (item.id === 'f-wardrobe' ? { ...item, x: 4.2 } : item)),
    ...extra,
  }
  return prefixIds(room)
}

// a big L with the whole gallery of stairs in it, and one more standing outside it
export const stairL = (extra = {}) => stairRoom({ id: 'stair-l', name: 'Stairs L', shape: 'L', notchWidth: 10, notchHeight: 20, rotation: 0, walls: Object.fromEntries(L_WALLS.map((key) => [key, true])), ...extra })

// the L with wallpaper on some faces of its own walls and on both sides of the wall inside it that has paint on both
export const paperedL = (room) => ({
  ...papered(room),
  wallPapers: { 'top:inside': paper('fill', 0.6, 'AAAA'), 'left:outside': paper('tile', 0.8, 'BBBB'), 'notchV:inside': paper('tile', 1.2, 'CCCC'), 'notchH:outside': paper('fill', 0.5, 'FFFF') },
})

// a turned room: the same room, turned about its middle
export const turned = (room, degrees) => ({ ...room, rotation: degrees })

// ---- where things are on the plan ------------------------------------------------------------------------------------------------

// a mirror: a vertical line at x = `about` (axis 'x', left becomes right) or a horizontal one at y = `about` (axis 'y')
export const reflection = (axis, about) => ({
  axis,
  about,
  point: (p) => (axis === 'x' ? { x: 2 * about - p.x, y: p.y } : { x: p.x, y: 2 * about - p.y }),
  vector: (v) => (axis === 'x' ? { x: -v.x, y: v.y } : { x: v.x, y: -v.y }),
  // an angle on the plan in radians, clockwise (the way the plan turns things, y grows down)
  angle: (a) => (axis === 'x' ? Math.PI - a : -a),
})

// where one door or window is on a wall of the room, as the plan draws it: the middle of the opening, its two ends, and the way its leaf swings
// (into the room, or out of it for a door set to open the other way), all in house metres
export function openingFacts(room, rooms, item) {
  const axis = doorAxis(room, rooms, item.wall)
  if (!axis) throw new Error(`"${room.name}" has no wall "${item.wall}"`)
  const [from, to] = openingRange(axis.length, item)
  const edge = roomWallEdges(room).find((e) => e.key === item.wall)
  // (a room that is planned with its neighbours has its walls centred on its outline and one that is turned has them just inside it, so a place on a wall is
  // taken on the outline: where it is along the wall is the same either way, and a flipped L can be either)
  const at = (s) => {
    const p = { x: axis.start.x + axis.u.x * s, y: axis.start.y + axis.u.y * s }
    const back = (p.x - edge.a.x) * edge.normal.x + (p.y - edge.a.y) * edge.normal.y
    return { x: p.x - edge.normal.x * back, y: p.y - edge.normal.y * back }
  }
  const inward = edge.normal
  const side = item.flip ? -1 : 1
  return { middle: at((from + to) / 2), start: at(from), end: at(to), swing: { x: inward.x * side, y: inward.y * side }, length: axis.length, along: axis.u }
}

// a picture's middle along its wall (a picture is not pushed in from the ends of the wall)
function pictureFacts(room, rooms, item) {
  const axis = doorAxis(room, rooms, item.wall)
  if (!axis) throw new Error(`"${room.name}" has no wall "${item.wall}"`)
  const edge = roomWallEdges(room).find((e) => e.key === item.wall)
  const p = { x: axis.start.x + axis.u.x * item.offset * axis.length, y: axis.start.y + axis.u.y * item.offset * axis.length }
  const back = (p.x - edge.a.x) * edge.normal.x + (p.y - edge.a.y) * edge.normal.y // (on the outline, as for a door)
  return { middle: { x: p.x - edge.normal.x * back, y: p.y - edge.normal.y * back } }
}

function roomFacts(room, rooms) {
  const house = (x, y) => roomPointToHouse(room, x, y)
  const vector = (x, y) => roomVectorToHouse(room, x, y)
  const turn = ((room.rotation ?? 0) * Math.PI) / 180
  const edges = roomWallEdges(room)

  const interior = (room.interiorWalls ?? []).map((wall) => {
    const length = Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1)
    const u = { x: (wall.x2 - wall.x1) / length, y: (wall.y2 - wall.y1) / length }
    const along = (s) => house(wall.x1 + u.x * s, wall.y1 + u.y * s)
    const opening = (item) => {
      const [from, to] = openingRange(length, item)
      const side = item.flip ? -1 : 1
      return { middle: along((from + to) / 2), start: along(from), swing: vector(-u.y * side, u.x * side) } // (a door swings to the wall's left-hand side as it is drawn)
    }
    return {
      ends: [house(wall.x1, wall.y1), house(wall.x2, wall.y2)],
      doors: (wall.doors ?? []).map(opening),
      windows: (wall.windows ?? []).map(opening),
      pictures: (wall.pictures ?? []).map((item) => ({ middle: along(item.offset * length) })),
      marked: wall.loadBearing === true,
      colour: wall.color ?? null,
      height: wall.height ?? null,
      // the paint on each side, with the way that side faces on the plan (the front is the side on the right as the wall is drawn from its first
      // end to its second: u turned a quarter clockwise, y being down), so that a side can be found again after a mirror whatever it is called
      sides: [
        { faces: vector(-u.y, u.x), colour: wall.frontColor ?? wall.color ?? null, paper: paperTag(wall.papers?.front) },
        { faces: vector(u.y, -u.x), colour: wall.backColor ?? wall.color ?? null, paper: paperTag(wall.papers?.back) },
      ],
    }
  })

  const furniture = (room.furniture ?? []).map((item) => {
    const cx = item.x + item.width / 2
    const cy = item.y + item.depth / 2
    const t = ((item.rotation ?? 0) * Math.PI) / 180
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => {
      const lx = (sx * item.width) / 2
      const ly = (sy * item.depth) / 2
      return house(cx + lx * Math.cos(t) - ly * Math.sin(t), cy + lx * Math.sin(t) + ly * Math.cos(t))
    })
    // an unturned piece faces the bottom of its box
    return { centre: house(cx, cy), front: vector(-Math.sin(t), Math.cos(t)), corners, size: [item.width, item.depth, item.height] }
  })

  const stairs = (room.stairs ?? []).map((stair) =>
    stairParts(stair).map((part) => {
      if (part.kind === 'spiral') return { kind: 'spiral', centre: house(part.cx + stair.x, part.cy + stair.y), dir: part.dir, start: part.start + turn, r: [part.r0, part.r1] }
      if (part.kind === 'winder') {
        const corners = [[part.x0, part.y0], [part.x1, part.y0], [part.x1, part.y1], [part.x0, part.y1]].map(([x, y]) => house(x + stair.x, y + stair.y))
        const faces = part.open.map(([nx, ny]) => vector(nx, ny)) // (the sides that are open to the air, as the way each faces)
        return { kind: 'winder', corners, pivot: house(part.pivotX + stair.x, part.pivotY + stair.y), dir: part.dir, start: part.start + turn, faces, climbs: [part.from, part.to, part.steps] }
      }
      const corners = [[part.x0, part.y0], [part.x1, part.y0], [part.x1, part.y1], [part.x0, part.y1]].map(([x, y]) => house(x + stair.x, y + stair.y))
      const heading = part.heading ? stairHeading(part.heading) : null
      return { kind: 'flight', corners, heading: heading ? vector(heading.x, heading.y) : null, climbs: [part.from, part.to, part.steps] }
    })
  )

  return {
    level: room.level ?? 0,
    outline: getRoomWorldPolygon(room),
    walls: edges.map((edge) => ({
      at: { x: (edge.a.x + edge.b.x) / 2, y: (edge.a.y + edge.b.y) / 2 },
      enabled: edge.enabled,
      colour: room.wallColors?.[edge.key] ?? null,
      outside: room.outsideColors?.[edge.key] ?? null,
      papers: ['inside', 'outside'].map((face) => paperTag(room.wallPapers?.[`${edge.key}:${face}`])),
      height: room.wallHeights?.[edge.key] ?? null,
      marked: room.loadBearing?.[edge.key] === true,
    })),
    doors: (room.doors ?? []).map((item) => ({ ...openingFacts(room, rooms, item), width: item.width, preset: item.preset ?? null })),
    windows: (room.windows ?? []).map((item) => ({ ...openingFacts(room, rooms, item), width: item.width, sill: item.sill ?? null })),
    pictures: (room.pictures ?? []).map((item) => pictureFacts(room, rooms, item)),
    interior,
    furniture,
    columns: (room.columns ?? []).map((column) => ({ centre: house(column.x, column.y), size: column.size ?? null, round: column.round === true })),
    beams: (room.beams ?? []).map((beam) => ({ ends: [house(beam.x1, beam.y1), house(beam.x2, beam.y2)], width: beam.width, depth: beam.depth })),
    stairs,
  }
}

// where everything is, room by room (same order as `rooms`)
export const worldFacts = (rooms) => rooms.map((room) => roomFacts(room, rooms))

// ---- comparing two plans: is `after` the mirror image of `before`? ----------------------------------------------------------------

const TOLERANCE = 1e-6
const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y)
const show = (value) => JSON.stringify(value, (key, v) => (typeof v === 'number' ? Math.round(v * 1e5) / 1e5 : v))
const sameAngle = (a, b) => Math.abs(Math.sin((a - b) / 2)) < TOLERANCE

// A list of what is wrong (empty when `after` is `before` reflected in `reflect`). `before` and `after` are lists of rooms in the same order;
// they need not have the same ids. Everything is judged by where it is on the plan, not by the numbers it is written with.
// What it leaves out on purpose: where a door's hinge is on a wall of the room (a mirror image of the leaf cannot be said: see flipRoom.js).
export function mirrorProblems(before, after, reflect) {
  const problems = []
  const a = worldFacts(before)
  const b = worldFacts(after)
  const point = (label, p, q) => {
    if (distance(reflect.point(p), q) > TOLERANCE) problems.push(`${label}: wanted ${show(reflect.point(p))}, found ${show(q)}`)
  }
  const vector = (label, v, w) => {
    const r = reflect.vector(v)
    if (Math.hypot(r.x - w.x, r.y - w.y) > TOLERANCE) problems.push(`${label}: wanted ${show(r)}, found ${show(w)}`)
  }
  const same = (label, x, y) => {
    if (JSON.stringify(x) !== JSON.stringify(y)) problems.push(`${label}: wanted ${show(x)}, found ${show(y)}`)
  }
  const pointSet = (label, ps, qs) => {
    if (ps.length !== qs.length) return problems.push(`${label}: ${ps.length} points became ${qs.length}`)
    ps.forEach((p, i) => {
      if (!qs.some((q) => distance(reflect.point(p), q) <= TOLERANCE)) problems.push(`${label} ${i}: ${show(reflect.point(p))} is not there`)
    })
  }
  const eachOf = (label, x, y, check) => {
    if (x.length !== y.length) return problems.push(`${label}: ${x.length} became ${y.length}`)
    x.forEach((item, i) => check(`${label} ${i}`, item, y[i]))
  }
  const opening = (label, p, q, { hinge = false, swing = true } = {}) => {
    point(`${label} middle`, p.middle, q.middle)
    if (swing) vector(`${label} swing`, p.swing, q.swing)
    if (hinge) point(`${label} hinge`, p.start, q.start)
    if (p.width !== undefined) same(`${label} width`, p.width, q.width)
  }

  eachOf('rooms', a, b, (name, p, q) => {
    same(`${name} level`, p.level, q.level)
    pointSet(`${name} outline`, p.outline, q.outline)
    eachOf(`${name} walls`, p.walls, q.walls, (wall, x) => {
      const found = q.walls.find((candidate) => distance(reflect.point(x.at), candidate.at) <= TOLERANCE)
      if (!found) return problems.push(`${wall}: nothing at ${show(reflect.point(x.at))}`)
      same(`${wall} switched on`, x.enabled, found.enabled)
      same(`${wall} colour`, x.colour, found.colour)
      same(`${wall} outside colour`, x.outside, found.outside)
      same(`${wall} height`, x.height, found.height)
      same(`${wall} load-bearing`, x.marked, found.marked)
    })
    eachOf(`${name} doors`, p.doors, q.doors, (label, x, y) => opening(label, x, y))
    eachOf(`${name} windows`, p.windows, q.windows, (label, x, y) => opening(label, x, y, { swing: false }))
    eachOf(`${name} pictures`, p.pictures, q.pictures, (label, x, y) => point(label, x.middle, y.middle))
    eachOf(`${name} walls inside`, p.interior, q.interior, (label, x, y) => {
      eachOf(`${label} ends`, x.ends, y.ends, (end, e, f) => point(end, e, f))
      eachOf(`${label} doors`, x.doors, y.doors, (door, e, f) => opening(door, e, f, { hinge: true })) // (the way a wall inside the room is drawn does keep the hinge in step)
      eachOf(`${label} windows`, x.windows, y.windows, (win, e, f) => opening(win, e, f, { swing: false }))
      eachOf(`${label} pictures`, x.pictures, y.pictures, (pic, e, f) => point(pic, e.middle, f.middle))
      ;['marked', 'colour', 'height'].forEach((field) => same(`${label} ${field}`, x[field], y[field]))
      // the paint on the side that faces some way is on the side that faces the mirrored way
      x.sides.forEach((side, i) => {
        const found = y.sides.find((candidate) => Math.hypot(reflect.vector(side.faces).x - candidate.faces.x, reflect.vector(side.faces).y - candidate.faces.y) <= TOLERANCE)
        if (!found) problems.push(`${label} side ${i}: nothing faces ${show(reflect.vector(side.faces))}`)
        else same(`${label} side ${i} colour`, side.colour, found.colour)
      })
    })
    eachOf(`${name} furniture`, p.furniture, q.furniture, (label, x, y) => {
      point(`${label} middle`, x.centre, y.centre)
      vector(`${label} front`, x.front, y.front)
      pointSet(`${label} corners`, x.corners, y.corners)
      same(`${label} size`, x.size, y.size)
    })
    eachOf(`${name} columns`, p.columns, q.columns, (label, x, y) => {
      point(label, x.centre, y.centre)
      same(`${label} look`, [x.size, x.round], [y.size, y.round])
    })
    eachOf(`${name} beams`, p.beams, q.beams, (label, x, y) => {
      eachOf(`${label} ends`, x.ends, y.ends, (end, e, f) => point(end, e, f))
      same(`${label} section`, [x.width, x.depth], [y.width, y.depth])
    })
    eachOf(`${name} stairs`, p.stairs, q.stairs, (label, x, y) =>
      eachOf(`${label} parts`, x, y, (part, e, f) => {
        if (e.kind !== f.kind) return problems.push(`${part}: ${e.kind} became ${f.kind}`)
        if (e.kind === 'spiral') {
          point(`${part} centre`, e.centre, f.centre)
          same(`${part} turns`, -e.dir, f.dir)
          if (!sameAngle(reflect.angle(e.start), f.start)) problems.push(`${part}: starts at ${show(f.start)}, wanted ${show(reflect.angle(e.start))}`)
          return undefined
        }
        if (e.kind === 'winder') {
          pointSet(`${part} corners`, e.corners, f.corners)
          point(`${part} pivot`, e.pivot, f.pivot)
          same(`${part} turns`, -e.dir, f.dir)
          if (!sameAngle(reflect.angle(e.start), f.start)) problems.push(`${part}: starts at ${show(f.start)}, wanted ${show(reflect.angle(e.start))}`)
          eachOf(`${part} open sides`, e.faces, f.faces, (side, x, y) => vector(side, x, y))
          same(`${part} climb`, e.climbs, f.climbs)
          return undefined
        }
        pointSet(`${part} corners`, e.corners, f.corners)
        if (e.heading) vector(`${part} heading`, e.heading, f.heading)
        else same(`${part} heading`, null, f.heading)
        same(`${part} climb`, e.climbs, f.climbs)
        return undefined
      })
    )
  })
  return problems
}
