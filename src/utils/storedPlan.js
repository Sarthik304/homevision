// What a saved design keeps in its "rooms" column. The rooms alone (a list) when the plan has no north set, exactly as every
// design has always been saved; once north is set, the rooms and north together ({ rooms, north }). So nothing already
// saved changes, the database needs no new column, and a shared design's link carries north as it carries the rooms.
import { sanitizeRooms } from './sanitizeRooms'
import { repairSharedOpenings } from './sharedOpenings'
import { cleanNorth } from './planKey'

export function toStoredPlan(rooms, north) {
  return north === null || north === undefined ? rooms : { rooms, north }
}

// -> { rooms, north } with the rooms checked like any design that comes from outside, or null when they cannot be used
export function fromStoredPlan(value) {
  const wrapped = value !== null && typeof value === 'object' && !Array.isArray(value)
  const rooms = repairSharedOpenings(sanitizeRooms(wrapped ? value.rooms : value))
  if (!rooms) return null
  return { rooms, north: wrapped ? cleanNorth(value.north) : null }
}
