// What a saved design keeps in its "rooms" column. The rooms alone (a list) when the plan has no north set and no 3D cut height,
// exactly as every design has always been saved; once either is set, the rooms with them ({ rooms, north, cutHeight }, each
// only when it is set). So nothing already saved changes, the database needs no new column, and a shared design's link
// carries them as it carries the rooms.
import { sanitizeRooms } from './sanitizeRooms'
import { repairSharedOpenings } from './sharedOpenings'
import { cleanNorth } from './planKey'
import { cleanCutHeight } from './cutaway'

export function toStoredPlan(rooms, north, cutHeight = null) {
  const noNorth = north === null || north === undefined
  const noCut = cutHeight === null || cutHeight === undefined
  return noNorth && noCut ? rooms : { rooms, ...(noNorth ? {} : { north }), ...(noCut ? {} : { cutHeight }) }
}

// -> { rooms, north, cutHeight } with the rooms checked like any design that comes from outside, or null when they cannot be used
export function fromStoredPlan(value) {
  const wrapped = value !== null && typeof value === 'object' && !Array.isArray(value)
  const rooms = repairSharedOpenings(sanitizeRooms(wrapped ? value.rooms : value))
  if (!rooms) return null
  return { rooms, north: wrapped ? cleanNorth(value.north) : null, cutHeight: wrapped ? cleanCutHeight(value.cutHeight) : null }
}
