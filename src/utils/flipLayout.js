// Flipping rooms about a line on the plan, as a mirror would: each chosen room is moved to where its reflection is, turned the way a
// reflection turns it, and has everything in it mirrored (flipRoom.js). Framework-free, for testing.
//
// The maths. A room's `x`, `y` are the top-left of its box before it is turned, and `rotation` (degrees, clockwise, 0 up to just under
// 360) turns it about the middle of that box. Reflecting the plan across a vertical line (axis 'x') or a horizontal one (axis 'y')
// moves the middle of the box to its mirror image, turns the room by `-rotation` instead of `rotation`, and mirrors the room's own
// frame (every reflection undoes a turn when it comes first: S R(t) = R(-t) S). So a flipped room is flipRoomContent with the same axis,
// at the reflected middle, with rotation -r.
//
// An L-shaped room is the exception: its mirror image cannot be drawn as an L in the same box, so it is written down as the same shape in the box
// the other way up and turned a quarter more, about the reflected middle (lFlip.js works out the box, the turn and everything in the room).
import { houseExtent } from './dimensionLines'
import { canFlip, FLIP_AXES, flipRoomContent, tidy, turnedTo } from './flipRoom'
import { flipLRoom } from './lFlip'

const refuse = (rooms, why) => ({ ok: false, rooms, why, note: '', about: null })
const isNumber = (value) => typeof value === 'number' && Number.isFinite(value)

// how many of these rooms' doorways and windows are also in a room that is not being flipped (the other half would stay where it was)
function openingsLeftBehind(rooms, picked) {
  const outside = new Set(rooms.filter((room) => !picked.has(room.id)).flatMap((room) => [...(room.doors ?? []), ...(room.windows ?? [])].map((item) => item.id)))
  const ids = new Set(rooms.filter((room) => picked.has(room.id)).flatMap((room) => [...(room.doors ?? []), ...(room.windows ?? [])].map((item) => item.id).filter((id) => outside.has(id))))
  return ids.size
}

// One room reflected across the line `about` (a coordinate: x for axis 'x', y for axis 'y').
export function flipRoomAbout(room, axis, about) {
  if (room.shape === 'L' && FLIP_AXES.includes(axis) && canFlip(room).ok) return flipLRoom(room, axis, about)
  const flipped = flipRoomContent(room, axis)
  if (axis === 'x') flipped.x = tidy(2 * about - room.x - room.width)
  else flipped.y = tidy(2 * about - room.y - room.height)
  if (room.rotation !== undefined && isNumber(room.rotation)) flipped.rotation = turnedTo(-room.rotation)
  return flipped
}

// -> { ok, rooms, why, note, about }: all the rooms, those in `ids` flipped across the vertical (axis 'x': left becomes right) or horizontal
// (axis 'y': top becomes bottom) line through the middle of their joint box, or through `about` (a coordinate on that axis, in metres)
// when it is given. The rooms not in `ids` are as they were (the very same objects). Ids do not change: a doorway two flipped rooms
// share is still one doorway. When something cannot be done, ok is false, `rooms` is the list as it was and `why` says so in words.
// `note` says, when it is not empty, that a doorway or window was left in two places because its other half is in a room that was not flipped.
// `about` is the line the rooms were flipped about (the one given, or the middle of their joint box), so that the plot can be flipped about the
// same one (flipPlan.js): null when nothing was done.
export function flipRooms(rooms, ids, axis, { about } = {}) {
  if (!FLIP_AXES.includes(axis)) return refuse(rooms, 'Choose to flip left to right or top to bottom.')
  const picked = new Set(ids ?? [])
  const chosen = rooms.filter((room) => picked.has(room.id))
  if (chosen.length === 0) return refuse(rooms, 'Pick at least one room to flip.')
  const blocked = chosen.map(canFlip).find((check) => !check.ok)
  if (blocked) return refuse(rooms, blocked.why)
  if (about !== undefined && !isNumber(about)) return refuse(rooms, 'The line to flip about has to be a place on the plan.')

  const box = houseExtent(chosen)
  const line = about ?? (axis === 'x' ? (box.left + box.right) / 2 : (box.top + box.bottom) / 2)
  const left = openingsLeftBehind(rooms, picked)
  return {
    ok: true,
    rooms: rooms.map((room) => (picked.has(room.id) ? flipRoomAbout(room, axis, line) : room)),
    why: '',
    about: line,
    note: left > 0 ? `${left === 1 ? 'A doorway or window is' : `${left} doorways or windows are`} shared with a room that was not flipped, so ${left === 1 ? 'it no longer lines up there' : 'they no longer line up there'}.` : '',
  }
}
