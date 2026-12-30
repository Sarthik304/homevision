// Flipping an L-shaped room. The app only draws an L with its corner missing at the top right (a box `width` x `height` with a notch
// `notchWidth` x `notchHeight` cut from its top right, turned by `rotation` about the middle of the box), so the mirror image of an L, which has
// its corner missing at the top left (or, flipped top to bottom, at the bottom right), cannot be drawn as one. But it is the same shape as an L
// turned a quarter of a turn: the L that is `height` wide and `width` tall, with its notch `notchHeight` wide and `notchWidth` tall, turned by
// -90 degrees (flipped left to right) or +90 (flipped top to bottom) more than the mirror image is turned. So a flipped L is written down as
// that L, standing where the mirror image stands, and everything in it is written down again in the room's new frame.
//
// The maths. A room's own frame is metres from its top-left corner before it is turned. Mirroring the room about a vertical or a horizontal line
// is, in the room's own frame, the mirror of the frame (x -> width - x, or y -> height - y), then the quarter turn that gets the corner back to
// the top right. Both ways of flipping come to the same map of the frame, a reflection in the diagonal that runs from the top-right to the
// bottom-left corner:
//
//     (x, y) -> (height - y, width - x)        in a box that is now `height` wide and `width` tall
//
// and only the turn of the room differs: -rotation - 90 degrees for a flip left to right, 90 - rotation for a flip top to bottom (the same
// as -rotation, the turn of any mirror image, and then the quarter turn). The middle of the box is where the reflected middle is, and does not
// move in the room's own frame.
//
// What the map does to everything in the room (each one pinned by a test that looks at where it really is on the plan):
//   - the walls: the L's six walls trade places as the map says, top <-> right, bottom <-> left and notchV <-> notchH (the notch's vertical wall
//     becomes its horizontal one), whatever is kept by wall: `walls`, `wallColors`, `outsideColors`, `wallPapers` (by wall and face),
//     `wallHeights`, `loadBearing`, and the `wall` of every door, window and picture.
//   - how far along a wall an opening is (`offset`): the plan counts it clockwise round the L (top, notchV, notchH, right, bottom, left), and a
//     reflection runs everything the other way round, so every offset is turned round (see reversedOffset); the same as for a four-sided room.
//   - doors keep swinging into the room (or out of it), as they do on any other room; a door on a wall drawn inside the room has its `flip`
//     turned over and its hinge mirrored (flipRoom.js says why).
//   - walls inside the room, columns and beams: their points go where the map puts them; the two sides of a wall inside trade their paint and
//     wallpaper (a reflection puts the side on the right of the wall on its left).
//   - furniture: its middle goes where the map puts it and it keeps its shape (the drawings are not mirrored, as in flipRoom.js); it faces
//     the way the reflection of where it faced says: 90 - rotation (a piece unturned faces the bottom of its box, and after the map that is
//     the left of its box, which is a turn of 90).
//   - stairs: the footprint goes where the map puts it, it climbs to the reflected side (n <-> e and s <-> w) and turns the other way round.
//
// Numbers are kept to a billionth of a metre so that flipping twice gives back exactly what was there (anything written with up to eight or
// nine decimals comes back to the last digit; the plan itself never has more than millimetres). Framework-free, for testing.
import { getLEdges } from '../constants/lshape'
import { STAIR_DIRECTIONS, stairSize, stairTurn } from './stairs'
import { SWAPPED_TURN, flipInnerDoor, isNumber, reversedOffset, swapSides, tidy, turnedTo } from './flipParts'

const WALL_AFTER = { top: 'right', right: 'top', bottom: 'left', left: 'bottom', notchV: 'notchH', notchH: 'notchV' }
const DIRECTION_AFTER = { n: 'e', e: 'n', s: 'w', w: 's' }

const wallAfter = (key) => (Object.hasOwn(WALL_AFTER, key) ? WALL_AFTER[key] : key)
// a list of values by wall ({ top: true }): the same values on the walls they go to (the keys come out in the order they went in)
const renameWalls = (map) => Object.fromEntries(Object.entries(map).map(([key, value]) => [wallAfter(key), value]))
// a room's wallpapers are kept by "<wall>:<face>" (see wallPapers.js): the wall it goes to, on the same face
const renamePaperWalls = (map) =>
  Object.fromEntries(Object.entries(map).map(([key, value]) => [`${wallAfter(key.slice(0, key.lastIndexOf(':')))}${key.slice(key.lastIndexOf(':'))}`, value]))

// whether `room` has the sizes an L needs, for flipRoom.js's canFlip
export const hasNotch = (room) => [room.width, room.height, room.notchWidth, room.notchHeight].every((value) => isNumber(value))

// `room` (an L-shaped room), flipped about a vertical line (axis 'x': left becomes right) or a horizontal one (axis 'y': top becomes bottom): a
// new room, written down as an L as the app draws it. `about` is the coordinate of the line on the plan (x for 'x', y for 'y'); without it the
// line goes through the middle of the room's box, so the room stays where its middle is.
export function flipLRoom(room, axis, about) {
  const across = room.width
  const down = room.height
  const notchAcross = room.notchWidth
  const notchDown = room.notchHeight
  // a point in the room's own frame -> where it is in the new one
  const at = (x, y) => ({ x: tidy(down - y), y: tidy(across - x) })
  const lengths = Object.fromEntries(getLEdges(across, down, notchAcross, notchDown).map(({ key, from, to }) => [key, Math.hypot(to.x - from.x, to.y - from.y)]))
  const list = (items, change) => (Array.isArray(items) ? items.map(change) : items)

  // a door, window or picture: on the wall that is now where it was, the same distance from the other end of it
  const flipOpening = (pushedIn) => (item) => {
    if (item.wall === undefined) return { ...item }
    const flipped = { ...item, wall: wallAfter(item.wall) }
    if (isNumber(item.offset)) flipped.offset = pushedIn ? reversedOffset(item.offset, item.width, lengths[item.wall]) : tidy(1 - item.offset)
    return flipped
  }

  const flipInteriorWall = (wall) => {
    const drawn = [wall.x1, wall.y1, wall.x2, wall.y2].every(isNumber)
    const [start, end] = drawn ? [at(wall.x1, wall.y1), at(wall.x2, wall.y2)] : []
    // (the side on the right as the wall is drawn is now the side that was on its left; each paint keeps its place in the wall's list of fields)
    return {
      ...swapSides(wall),
      ...(wall.papers ? { papers: swapSides(wall.papers) } : {}),
      ...(drawn ? { x1: start.x, y1: start.y, x2: end.x, y2: end.y } : {}),
      ...(wall.doors ? { doors: wall.doors.map(flipInnerDoor) } : {}),
      ...(wall.windows ? { windows: wall.windows.map((item) => ({ ...item })) } : {}),
      ...(wall.pictures ? { pictures: wall.pictures.map((item) => ({ ...item })) } : {}),
    }
  }

  const flipPiece = (item) => {
    const middle = [item.x, item.y, item.width, item.depth].every(isNumber) ? at(item.x + item.width / 2, item.y + item.depth / 2) : null
    return {
      ...item,
      ...(middle ? { x: tidy(middle.x - item.width / 2), y: tidy(middle.y - item.depth / 2) } : {}),
      rotation: turnedTo(90 - (isNumber(item.rotation) ? item.rotation : 0)),
    }
  }

  const flipStair = (stair) => {
    // (a stair that does not say which way it climbs climbs north, as the app draws it)
    const flipped = { ...stair, direction: DIRECTION_AFTER[STAIR_DIRECTIONS.includes(stair.direction) ? stair.direction : 'n'] }
    if (isNumber(stair.x) && isNumber(stair.y)) {
      // (the footprint's top-left corner is where its bottom-right corner goes: the map turns the box over)
      const { w, h } = stairSize(stair)
      const corner = at(stair.x + w, stair.y + h)
      flipped.x = corner.x
      flipped.y = corner.y
    }
    const turn = stairTurn(stair)
    if (turn) flipped.turn = SWAPPED_TURN[turn]
    return flipped
  }

  const flipColumn = (column) => (isNumber(column.x) && isNumber(column.y) ? { ...column, ...at(column.x, column.y) } : { ...column })

  const flipBeam = (beam) => {
    if (![beam.x1, beam.y1, beam.x2, beam.y2].every(isNumber)) return { ...beam }
    const [start, end] = [at(beam.x1, beam.y1), at(beam.x2, beam.y2)]
    return { ...beam, x1: start.x, y1: start.y, x2: end.x, y2: end.y }
  }

  const next = { ...room }
  if (room.walls) next.walls = renameWalls(room.walls)
  if (room.wallColors) next.wallColors = renameWalls(room.wallColors)
  if (room.outsideColors) next.outsideColors = renameWalls(room.outsideColors)
  if (room.wallPapers) next.wallPapers = renamePaperWalls(room.wallPapers)
  if (room.wallHeights) next.wallHeights = renameWalls(room.wallHeights)
  if (room.loadBearing) next.loadBearing = renameWalls(room.loadBearing)
  if (room.doors) next.doors = list(room.doors, flipOpening(true))
  if (room.windows) next.windows = list(room.windows, flipOpening(true))
  if (room.pictures) next.pictures = list(room.pictures, flipOpening(false))
  if (room.interiorWalls) next.interiorWalls = list(room.interiorWalls, flipInteriorWall)
  if (room.furniture) next.furniture = list(room.furniture, flipPiece)
  if (room.stairs) next.stairs = list(room.stairs, flipStair)
  if (room.columns) next.columns = list(room.columns, flipColumn)
  if (room.beams) next.beams = list(room.beams, flipBeam)

  // the box is the other way up, about the same middle (moved to its mirror image when a line is given), and the room is turned as said above
  const middleX = room.x + across / 2
  const middleY = room.y + down / 2
  const reflectedX = axis === 'x' && isNumber(about) ? 2 * about - middleX : middleX
  const reflectedY = axis === 'y' && isNumber(about) ? 2 * about - middleY : middleY
  next.x = tidy(reflectedX - down / 2)
  next.y = tidy(reflectedY - across / 2)
  next.width = down
  next.height = across
  next.notchWidth = notchDown
  next.notchHeight = notchAcross
  next.rotation = turnedTo((isNumber(room.rotation) ? -room.rotation : 0) + (axis === 'x' ? -90 : 90))
  return next
}
