// Flipping what is inside one room: everything in the room's own frame (measured from its top-left corner, before the room is
// turned) is mirrored left to right (axis 'x') or top to bottom (axis 'y'). The room's own place, size and turn are not touched
// here (flipLayout.js moves the room itself), except for an L-shaped room (below). Framework-free, for testing.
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
// An L-shaped room is the one kind that cannot keep its own shape: the app only draws an L with its corner missing at the top right, and the
// mirror image of one has it missing at the top left. It is written down as the same shape turned a quarter of a turn, which changes the box
// (its width and height trade places, as do the notch's) and the room's turn, and everything in it is written down again in that frame: that is
// all in lFlip.js, and flipRoomContent hands an L over to it. The drawings are not mirrored (above).
import { getQuadEdges, quadCornersOf } from '../constants/quad'
import { stairSize, stairTurn } from './stairs'
import { SWAPPED_TURN, flipInnerDoor, isNumber, reversedOffset, swapSides, tidy, turnedTo } from './flipParts'
import { flipLRoom, hasNotch } from './lFlip'

export { tidy, turnedTo }

export const FLIP_AXES = ['x', 'y']

// whether a room can be flipped, and if not why (in words to show to a person). Any room can, whatever its shape; only an L-shaped room that
// has lost the size of its notch has nothing to flip.
export function canFlip(room) {
  if (room?.shape === 'L' && !hasNotch(room)) return { ok: false, why: `The L-shaped room '${room.name}' has no size for its corner, so it cannot be flipped.` }
  return { ok: true, why: '' }
}

const SWAPPED_WALLS = { x: { left: 'right', right: 'left' }, y: { top: 'bottom', bottom: 'top' } }
const swapWall = (key, axis) => SWAPPED_WALLS[axis][key] ?? key
// a list of values by wall ({ top: true }): the same values on the mirrored walls (the keys come out in the order they went in)
const swapWalls = (map, axis) => Object.fromEntries(Object.entries(map).map(([key, value]) => [swapWall(key, axis), value]))
// a room's wallpapers are kept by "<wall>:<face>" (see wallPapers.js): the wall's mirror, on the same face
const swapPaperWalls = (map, axis) =>
  Object.fromEntries(Object.entries(map).map(([key, value]) => [`${swapWall(key.slice(0, key.lastIndexOf(':')), axis)}${key.slice(key.lastIndexOf(':'))}`, value]))

const SWAPPED_DIRECTION = { x: { e: 'w', w: 'e' }, y: { n: 's', s: 'n' } }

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

function flipOpening(item, room, axis, { pushedIn }) {
  if (item.wall === undefined) return { ...item }
  const flipped = { ...item, wall: swapWall(item.wall, axis) }
  if (!reversesOffset(room, item.wall, axis)) return flipped
  flipped.offset = pushedIn ? reversedOffset(item.offset, item.width, wallLength(room, item.wall)) : isNumber(item.offset) ? tidy(1 - item.offset) : item.offset
  return flipped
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
// An L-shaped room is the exception to "the same place, size and turn": its box is the other way up (its width and height, and its notch's, trade
// places) and it is turned a quarter more, about the same middle, so that what comes back is the room flipped about the middle of its box, as
// the app draws an L (see lFlip.js; `about` there moves the middle).
export function flipRoomContent(room, axis) {
  if (!FLIP_AXES.includes(axis) || !canFlip(room).ok) return { ...room }
  if (room.shape === 'L') return flipLRoom(room, axis)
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
