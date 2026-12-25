// The rooms a blank plan starts from: a name and a sensible size, in whole numbers of the unit the plan is in
// (so a bedroom is 12 × 12 ft, or 3.5 × 3.5 m, and never 3.6576 of anything).
import { METERS_PER_FOOT, roundDisplayLength } from '../utils/units'

export const ROOM_KINDS = [
  { key: 'living', name: 'Living room', metres: [5, 4], feet: [15, 12] },
  { key: 'bedroom', name: 'Bedroom', metres: [3.5, 3.5], feet: [12, 12] },
  { key: 'kitchen', name: 'Kitchen', metres: [3, 3], feet: [10, 10] },
  { key: 'toilet', name: 'Toilet', metres: [1.5, 2], feet: [5, 7] },
]

// [width, height] in metres of this kind of room for a plan shown in `unit`
export function kindSize(kind, unit) {
  return unit === 'm' ? kind.metres : kind.feet.map((feet) => feet * METERS_PER_FOOT)
}

// "12 × 12 ft"
export function kindSizeText(kind, unit) {
  const [width, height] = kindSize(kind, unit)
  return `${roundDisplayLength(width, unit, 1)} × ${roundDisplayLength(height, unit, 1)} ${unit}`
}

// "Bedroom", then "Bedroom 2", "Bedroom 3"… whichever is not taken yet
export function uniqueRoomName(base, rooms) {
  const taken = new Set(rooms.map((room) => room.name))
  if (!taken.has(base)) return base
  let n = 2
  while (taken.has(`${base} ${n}`)) n++
  return `${base} ${n}`
}
