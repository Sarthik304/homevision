// The small pieces every kind of room is flipped with (flipRoom.js for a plain or four-sided room, lFlip.js for an L-shaped one): numbers kept to
// a billionth, angles kept in a turn, the two sides of a wall inside a room trading places, and the like. Framework-free, for testing.

export const isNumber = (value) => typeof value === 'number' && Number.isFinite(value)

// to a billionth, and never -0
export const tidy = (value) => Math.round(value * 1e9) / 1e9 + 0

// an angle in degrees as the app keeps them: 0 up to just under 360
export const turnedTo = (degrees) => tidy((((degrees % 360) + 360) % 360))

// what is on the right of a wall inside a room as it is drawn goes to its left in a mirror: the two sides trade their paint and their wallpaper
const SWAPPED_SIDES = { frontColor: 'backColor', backColor: 'frontColor', front: 'back', back: 'front' }
export const swapSides = (map) => Object.fromEntries(Object.entries(map).map(([key, value]) => [SWAPPED_SIDES[key] ?? key, value]))

// a mirror makes a stair that turns left turn right (and the other way round), whatever it is shaped like
export const SWAPPED_TURN = {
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

// The `offset` of a door or window turned round along its wall: 1 - offset. An opening too near the start of its wall is drawn pushed in from it
// (its middle is never nearer than half its width), and one too near the far end is cut short by it, which no mirror image can be (a cut short
// opening cannot start at the wall's start). Such an opening is turned round by where its middle is drawn (pushed in at both ends), so it comes
// out the width it was, at the end of the wall it was at.
export function reversedOffset(offset, width, length) {
  if (!isNumber(offset)) return offset
  if (!isNumber(width) || !(length > 0)) return tidy(1 - offset)
  const half = Math.min(width, length) / 2
  const middle = Math.min(length - half, Math.max(half, offset * length)) / length
  const fits = Math.abs(middle - offset) < 1e-9
  return tidy(1 - (fits ? offset : middle))
}

// what a door on a wall drawn inside the room does when the room is mirrored: it stays where it is along the wall (the wall keeps its direction),
// and turns the other way over, so that it swings to the mirrored side
export function flipInnerDoor(door) {
  const { flip, ...rest } = door
  return flip === true ? rest : { ...rest, flip: true }
}
