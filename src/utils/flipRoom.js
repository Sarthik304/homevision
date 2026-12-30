// Flipping what is inside one room: everything in the room's own frame (measured from its top-left corner, before the room is
// turned) is mirrored left to right (axis 'x') or top to bottom (axis 'y'). The room's own place, size and turn are not touched
// here (flipLayout.js moves the room itself). Framework-free, for testing.
//
// How each thing is mirrored (every one of these was worked out from the code that draws it, and is pinned by a test that looks at where
// things really are on the plan):
//   - the walls: left and right trade places when flipping left to right; top and bottom when flipping top to bottom. That covers
//     `walls`, `wallColors` (the inside paint), `outsideColors` (the outside paint), `wallPapers` (the wallpaper, by wall and face), `wallHeights`, `loadBearing` and the `wall` of every
//     door, window and picture. Each face of a wall keeps its place in the world: the paint on the outside of the left wall is on the
//     outside of the right wall afterwards.
//   - a wall drawn inside the room has a front (the side on the right as it is drawn from its first end to its second) and a back. A mirror
//     puts what was on the right on the left, so `frontColor` and `backColor` trade places (the paint on a given side of the wall in the
//     world is the same after the flip). A wall painted before the two were told apart has one `color` for both sides, which stays.
//   - how far along a wall a door, window or picture is (`offset`, 0 to 1): the plan counts it in the way the wall is drawn, which on a
//     plain room is left to right along the top and bottom walls and top to bottom down the left and right ones, and on a four-sided
//     room is clockwise round the outline. So on a plain room an opening keeps its `offset` on a wall that changes sides and has it
//     turned round (1 - offset) on a wall that stays; on a four-sided room every wall is drawn the other way round after a mirror, so
//     every offset is turned round.
//   - doors: a door still swings into its room, or still out of it if it did. The leaf is hinged at the start of its opening as the
//     wall is drawn (the model cannot say anything else), so a door on a wall of a plain room has its hinge at the other end of the
//     opening than a true mirror image would have: a door that was hinged at its left now has its hinge at the left of the mirrored
//     opening, not at the right. A door on a wall drawn inside the room keeps its direction, so its hinge IS mirrored, and its `flip`
//     is turned over so that it swings to the mirrored side.
//   - furniture, columns, beams, stairs and the walls inside the room: moved to the mirrored place. A piece keeps its own shape: the
//     drawings are not mirrored (a corner sofa stays the same way round, as does a picture hung on a wall), only its place and the
//     way it faces. A piece is drawn the same on its left and right and faces the bottom of its box when it is not turned, so flipping
//     left to right turns it by -r and flipping top to bottom by 180 - r (a bed against the top wall ends up against the bottom wall
//     with its head to the bottom, which is what a mirror shows).
//   - stairs: each has a left and a right form, and the way it climbs: the flight that climbs towards the left or right of the plan
//     changes with a left-right flip (n and s stay), the one that climbs to the top or bottom with a top-bottom flip (e and w stay),
//     and the turn is the other way round ('left' <-> 'right', 'u-left' <-> 'u-right', 'spiral-left' <-> 'spiral-right').
//
// Numbers are kept to a billionth of a metre so that flipping twice gives back exactly what was there (anything written with up to
// nine decimals comes back to the last digit; the plan itself never has more than millimetres).
//
// Not done: an L-shaped room (the app only draws an L with its corner missing at the top right: its mirror image cannot be drawn, see
// canFlip), and the drawings are not mirrored (above).
import { getQuadEdges, quadCornersOf } from '../constants/quad'
import { stairSize, stairTurn } from './stairs'

export const FLIP_AXES = ['x', 'y']

const isNumber = (value) => typeof value === 'number' && Number.isFinite(value)
// to a billionth, and never -0
export const tidy = (value) => Math.round(value * 1e9) / 1e9 + 0

// an angle in degrees as the app keeps them: 0 up to just under 360
export const turnedTo = (degrees) => tidy((((degrees % 360) + 360) % 360))

// whether a room can be flipped, and if not why (in words to show to a person)
export function canFlip(room) {
  if (room?.shape === 'L') return { ok: false, why: `The L-shaped room '${room.name}' cannot be flipped yet: the app only draws an L with its corner missing at the top right.` }
  return { ok: true, why: '' }
}

const SWAPPED_WALLS = { x: { left: 'right', right: 'left' }, y: { top: 'bottom', bottom: 'top' } }
const swapWall = (key, axis) => SWAPPED_WALLS[axis][key] ?? key
// a list of values by wall ({ top: true }): the same values on the mirrored walls (the keys come out in the order they went in)
const swapWalls = (map, axis) => Object.fromEntries(Object.entries(map).map(([key, value]) => [swapWall(key, axis), value]))
// a room's wallpapers are kept by "<wall>:<face>" (see wallPapers.js): the wall's mirror, on the same face
const swapPaperWalls = (map, axis) =>
  Object.fromEntries(Object.entries(map).map(([key, value]) => [`${swapWall(key.slice(0, key.lastIndexOf(':')), axis)}${key.slice(key.lastIndexOf(':'))}`, value]))
// what is on the right of a wall inside a room as it is drawn goes to its left in a mirror: the two sides trade their paint and their wallpaper
const SWAPPED_SIDES = { frontColor: 'backColor', backColor: 'frontColor', front: 'back', back: 'front' }
const swapSides = (map) => Object.fromEntries(Object.entries(map).map(([key, value]) => [SWAPPED_SIDES[key] ?? key, value]))

const SWAPPED_DIRECTION = { x: { e: 'w', w: 'e' }, y: { n: 's', s: 'n' } }
const SWAPPED_TURN = {
  left: 'right',
  right: 'left',
  'u-left': 'u-right',
  'u-right': 'u-left',
  'spiral-left': 'spiral-right',
  'spiral-right': 'spiral-left',
  'winder-left': 'winder-right',
  'winder-right': 'winder-left',
  'half-winder-left': 'half-winder-right',
  'half-winder-right': 'half-winder-left',
}

// whether the plan counts an opening's `offset` the other way round on this wall once the room is mirrored (see the top)
const reversesOffset = (room, key, axis) => (room.shape === 'quad' ? true : axis === 'x' ? key === 'top' || key === 'bottom' : key === 'left' || key === 'right')

// how long one of the room's walls is, in metres (NaN for a wall it does not have)
function wallLength(room, key) {
  if (room.shape === 'quad') {
    const edge = getQuadEdges(quadCornersOf(room)).find((e) => e.key === key)
    return edge ? Math.hypot(edge.to.x - edge.from.x, edge.to.y - edge.from.y) : NaN
  }
  return key === 'top' || key === 'bottom' ? room.width : key === 'left' || key === 'right' ? room.height : NaN
}

// The `offset` of a door or window turned round along its wall: 1 - offset. An opening too near the start of its wall is drawn pushed in from it
// (its middle is never nearer than half its width), and one too near the far end is cut short by it, which no mirror image can be (a cut short
// opening cannot start at the wall's start). Such an opening is turned round by where its middle is drawn (pushed in at both ends), so it comes
// out the width it was, at the end of the wall it was at.
function reversed(offset, width, length) {
  if (!isNumber(offset)) return offset
  if (!isNumber(width) || !(length > 0)) return tidy(1 - offset)
  const half = Math.min(width, length) / 2
  const middle = Math.min(length - half, Math.max(half, offset * length)) / length
  const fits = Math.abs(middle - offset) < 1e-9
  return tidy(1 - (fits ? offset : middle))
}

function flipOpening(item, room, axis, { pushedIn }) {
  if (item.wall === undefined) return { ...item }
  const flipped = { ...item, wall: swapWall(item.wall, axis) }
  if (!reversesOffset(room, item.wall, axis)) return flipped
  flipped.offset = pushedIn ? reversed(item.offset, item.width, wallLength(room, item.wall)) : isNumber(item.offset) ? tidy(1 - item.offset) : item.offset
  return flipped
}

// what an opening on a wall drawn inside the room does: it stays where it is along the wall (the wall keeps its direction), and a door turns
// the other way over, so that it swings to the mirrored side
function flipInnerDoor(door) {
  const { flip, ...rest } = door
  return flip === true ? rest : { ...rest, flip: true }
}

function flipInteriorWall(wall, room, axis) {
  const across = axis === 'x' ? room.width : room.height
  const [a, b] = axis === 'x' ? ['x1', 'x2'] : ['y1', 'y2']
  // (the side on the right as the wall is drawn is now the side that was on its left; each paint keeps its place in the wall's list of fields)
  return {
    ...swapSides(wall),
    ...(wall.papers ? { papers: swapSides(wall.papers) } : {}),
    ...(isNumber(wall[a]) ? { [a]: tidy(across - wall[a]) } : {}),
    ...(isNumber(wall[b]) ? { [b]: tidy(across - wall[b]) } : {}),
    ...(wall.doors ? { doors: wall.doors.map(flipInnerDoor) } : {}),
    ...(wall.windows ? { windows: wall.windows.map((item) => ({ ...item })) } : {}),
    ...(wall.pictures ? { pictures: wall.pictures.map((item) => ({ ...item })) } : {}),
  }
}

function flipPiece(item, room, axis) {
  if (axis === 'x') return { ...item, x: tidy(room.width - item.x - item.width), ...(isNumber(item.rotation) ? { rotation: turnedTo(-item.rotation) } : {}) }
  return { ...item, y: tidy(room.height - item.y - item.depth), rotation: turnedTo(180 - (isNumber(item.rotation) ? item.rotation : 0)) }
}

function flipStair(stair, room, axis) {
  const { w, h } = stairSize(stair)
  const flipped = { ...stair, direction: SWAPPED_DIRECTION[axis][stair.direction] ?? stair.direction }
  if (axis === 'x') flipped.x = tidy(room.width - stair.x - w)
  else flipped.y = tidy(room.height - stair.y - h)
  const turn = stairTurn(stair)
  if (turn) flipped.turn = SWAPPED_TURN[turn]
  return flipped
}

const flipColumn = (column, room, axis) => (axis === 'x' ? { ...column, x: tidy(room.width - column.x) } : { ...column, y: tidy(room.height - column.y) })

function flipBeam(beam, room, axis) {
  if (axis === 'x') return { ...beam, x1: tidy(room.width - beam.x1), x2: tidy(room.width - beam.x2) }
  return { ...beam, y1: tidy(room.height - beam.y1), y2: tidy(room.height - beam.y2) }
}

// a four-sided room's corners: the corner that was top left is now top right (and so on), in the same four keys
function flipCorners(corners, room, axis) {
  const point = (p) => (axis === 'x' ? { x: tidy(room.width - p.x), y: p.y } : { x: p.x, y: tidy(room.height - p.y) })
  const source = axis === 'x' ? { tl: 'tr', tr: 'tl', br: 'bl', bl: 'br' } : { tl: 'bl', tr: 'br', br: 'tr', bl: 'tl' }
  return Object.fromEntries(Object.keys(corners).map((key) => [key, point(corners[source[key]] ?? corners[key])]))
}

// `room` with everything in it mirrored, `axis` 'x' (left becomes right) or 'y' (top becomes bottom): a new room, with the same place, size
// and turn. A room that cannot be flipped (see canFlip) comes back as it is, in a new room; check first.
export function flipRoomContent(room, axis) {
  if (!FLIP_AXES.includes(axis) || !canFlip(room).ok) return { ...room }
  const list = (items, change) => (Array.isArray(items) ? items.map(change) : items)
  const next = { ...room }
  if (room.walls) next.walls = swapWalls(room.walls, axis)
  if (room.wallColors) next.wallColors = swapWalls(room.wallColors, axis)
  if (room.outsideColors) next.outsideColors = swapWalls(room.outsideColors, axis)
  if (room.wallPapers) next.wallPapers = swapPaperWalls(room.wallPapers, axis)
  if (room.wallHeights) next.wallHeights = swapWalls(room.wallHeights, axis)
  if (room.loadBearing) next.loadBearing = swapWalls(room.loadBearing, axis)
  if (room.corners) next.corners = flipCorners(room.corners, room, axis)
  if (room.doors) next.doors = list(room.doors, (door) => flipOpening(door, room, axis, { pushedIn: true }))
  if (room.windows) next.windows = list(room.windows, (win) => flipOpening(win, room, axis, { pushedIn: true }))
  if (room.pictures) next.pictures = list(room.pictures, (picture) => flipOpening(picture, room, axis, { pushedIn: false }))
  if (room.interiorWalls) next.interiorWalls = list(room.interiorWalls, (wall) => flipInteriorWall(wall, room, axis))
  if (room.furniture) next.furniture = list(room.furniture, (item) => flipPiece(item, room, axis))
  if (room.stairs) next.stairs = list(room.stairs, (stair) => flipStair(stair, room, axis))
  if (room.columns) next.columns = list(room.columns, (column) => flipColumn(column, room, axis))
  if (room.beams) next.beams = list(room.beams, (beam) => flipBeam(beam, room, axis))
  return next
}
