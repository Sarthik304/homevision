// How high each wall is. Every wall is as high as the floor to ceiling (WALL_HEIGHT) unless it is set lower: a half wall, a
// breakfast-counter wall, a low garden wall. A plan made before this existed has no heights, so it is exactly as it was.
//   - a room's own wall (one side of it, by its key): the room's `wallHeights`, { top: 1.2 }, only for the walls that are lower;
//   - a wall drawn inside a room: its own `height`, only when it is lower.
// A wall is never higher than the floor to ceiling: the ceiling, the floor above and the roof all sit there.
// Framework-free, for testing.
import { WALL_HEIGHT } from '../constants/levels'
import { DEFAULT_SILL, DOOR_HEIGHT } from '../constants/openings'
import { cleanCutHeight, MIN_CUT_HEIGHT } from './cutaway'
import { adjacentWalls } from './sharedOpenings'
import { roomWallEdges } from './sharedWalls'

export const MIN_WALL_HEIGHT = MIN_CUT_HEIGHT // metres: as low as a wall goes (the lowest the 3D cut goes, too)
export const MAX_WALL_HEIGHT = WALL_HEIGHT

// The usual lower walls, offered as buttons (metres): about waist height, and about counter height
export const HALF_WALL = 1.2
export const LOW_WALL = 0.9

// a height in metres a wall can be built to, to the centimetre; null for "the full height" (nothing to remember): no number, or
// as high as the walls usually are
export const cleanWallHeight = (value) => cleanCutHeight(value)

// how high one of a room's walls is, in metres
export const boundaryHeight = (room, key) => cleanWallHeight(room?.wallHeights?.[key]) ?? WALL_HEIGHT

// how high a wall drawn inside a room is, in metres
export const interiorHeight = (wall) => cleanWallHeight(wall?.height) ?? WALL_HEIGHT

export const isLowered = (height) => height < WALL_HEIGHT - 1e-6

// the room's heights with `key` set to `metres` (back to the full height when that is as high as the walls are); undefined when no wall is lowered
function withHeight(heights, key, metres) {
  const next = { ...(heights ?? {}) }
  const kept = cleanWallHeight(metres)
  if (kept === null) delete next[key]
  else next[key] = kept
  return Object.keys(next).length > 0 ? next : undefined
}

function setOn(room, key, metres) {
  const heights = withHeight(room.wallHeights, key, metres)
  const { wallHeights: _unused, ...rest } = room // eslint-disable-line no-unused-vars
  return heights ? { ...rest, wallHeights: heights } : rest
}

const FIT = 0.1 // metres: how far apart two walls' lengths can be and still be the same wall

// The rooms whose wall `key` of `room` is the very same wall as one of theirs: it lies flush against the whole of it, from end to end
// (a room beside it, its wall the same length). Those are set to the same height with it, so a wall two rooms share is one height
// and not a tall half and a low half. A wall only partly against a neighbour's is a different wall to each, and stays its own.
// -> [{ room, wallKey }]
export function wallPartners(rooms, room, key) {
  return adjacentWalls(rooms, room, key)
    .filter((link) => {
      if (link.lo > 0.02 || link.hi < 0.98) return false // (this wall does not run all along theirs... and theirs along this)
      const theirs = roomWallEdges(link.room).find((edge) => edge.key === link.wallKey)
      if (!theirs) return false
      return Math.abs(Math.hypot(theirs.b.x - theirs.a.x, theirs.b.y - theirs.a.y) - link.length) <= FIT
    })
    .map((link) => ({ room: link.room, wallKey: link.wallKey }))
}

// -> { rooms, partners }: the rooms with one of `roomId`'s walls set to `metres` (null or the full height: back to the usual), and the
// rooms whose walls were set with it because they are the same wall (see wallPartners)
export function withBoundaryHeight(rooms, roomId, key, metres) {
  const room = rooms.find((r) => r.id === roomId)
  if (!room) return { rooms, partners: [] }
  const partners = wallPartners(rooms, room, key)
  const next = rooms.map((r) => {
    if (r.id === roomId) return setOn(r, key, metres)
    const partner = partners.find((p) => p.room.id === r.id)
    return partner ? setOn(r, partner.wallKey, metres) : r
  })
  return { rooms: next, partners: partners.map((p) => p.room) }
}

// How a wall's top, and what is fitted to it, follow the 3D view's cut (see cutaway.js): the height a wall is cut down to, which is its
// own height unless the cut is lower still. `cut` is null for no cut; null again comes back when the wall is as high as the walls are and
// there is no cut, which every function of cutaway.js reads as "full walls".
export function limitFor(cut, height) {
  if (!isLowered(height)) return cut ?? null
  return cut === null || cut === undefined ? height : Math.min(cut, height)
}

// The heights offered as buttons for a plan shown in `unit`: [{ key, meters, label }], the full wall first. Half and low are whole numbers of
// the plan's unit, as the door and window presets are (4 ft and 3 ft, or 1.2 m and 0.9 m).
export function heightPresets(unit) {
  const imperial = unit !== 'm'
  const half = imperial ? cleanWallHeight(4 * 0.3048) : HALF_WALL
  const low = imperial ? cleanWallHeight(3 * 0.3048) : LOW_WALL
  return [
    { key: 'full', meters: WALL_HEIGHT, label: 'Full height' },
    { key: 'half', meters: half, label: `Half wall · ${imperial ? '4 ft' : '1.2 m'}` },
    { key: 'low', meters: low, label: `Low wall · ${imperial ? '3 ft' : '0.9 m'}` },
  ]
}

export const sameHeight = (a, b) => Math.abs(a - b) < 0.011

// How many of a wall's fittings reach above `height` and so are cut off by it: doors (all as tall as a door is), windows (from their
// sill up), and pictures hung there. `wall` has doors, windows and pictures lists (a room's own lists, narrowed to the wall).
export function fittingsAbove({ doors = [], windows = [], pictures = [] }, height) {
  return {
    doors: DOOR_HEIGHT > height + 1e-3 ? doors.length : 0,
    windows: windows.filter((win) => (win.sill ?? DEFAULT_SILL) + Math.min(win.height ?? 1.2, WALL_HEIGHT) > height + 1e-3).length,
    pictures: pictures.filter((picture) => picture.bottom + picture.height > height + 1e-3).length,
  }
}

// what a lowered wall does to the fittings on it, in a plain sentence; '' when none is cut off
export function cutOffText({ doors, windows, pictures }) {
  const openings = doors + windows
  const parts = []
  if (openings > 0) parts.push(`${openings === 1 ? 'A door or window here reaches' : `${openings} doors and windows here reach`} above the top of the wall, so ${openings === 1 ? 'it stops' : 'they stop'} there in the 3D view.`)
  if (pictures > 0) parts.push(`${pictures === 1 ? 'A picture hangs' : `${pictures} pictures hang`} above the top of the wall, so ${pictures === 1 ? 'it is' : 'they are'} left out of the 3D view until the wall is higher.`)
  return parts.join(' ')
}

const WALL_NAMES = { top: 'Top', bottom: 'Bottom', left: 'Left', right: 'Right', notchV: 'Notch (side)', notchH: 'Notch (top)' }

// the name of one of a room's walls, as a heading or for a screen reader
export const boundaryWallName = (key) => `${WALL_NAMES[key] ?? key} wall`

// the sentence under a wall's height: that a neighbour's wall is set with it, and what lowering it cuts off. `wall` has doors, windows and
// pictures lists; `partners` are the other rooms that share it.
export function noteFor(wall, meters, partners) {
  const cutOff = isLowered(meters) ? cutOffText(fittingsAbove(wall, meters)) : ''
  const shared = partners.length > 0 ? `This wall is shared with ${partners.map((p) => p.name).join(' and ')}, so its height is set there too.` : ''
  return [shared, cutOff].filter(Boolean).join(' ')
}
