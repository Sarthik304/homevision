// What a saved design keeps in its "rooms" column. The rooms alone (a list) when the plan has no north set, no 3D cut height and no
// plot and no brief, exactly as every design has always been saved; once any is set, the rooms with them ({ rooms, north, cutHeight, plot, brief }, each
// only when it is set). So nothing already saved changes, the database needs no new column, and a shared design's link
// carries them as it carries the rooms.
import { sanitizeRooms } from './sanitizeRooms'
import { repairSharedOpenings } from './sharedOpenings'
import { cleanNorth } from './planKey'
import { cleanCutHeight } from './cutaway'
import { cleanPlot } from './plot'
import { cleanBrief } from './brief'

export function toStoredPlan(rooms, north, cutHeight = null, plot = null, brief = null) {
  const noNorth = north === null || north === undefined
  const noCut = cutHeight === null || cutHeight === undefined
  const noPlot = plot === null || plot === undefined
  const noBrief = brief === null || brief === undefined
  return noNorth && noCut && noPlot && noBrief ? rooms : { rooms, ...(noNorth ? {} : { north }), ...(noCut ? {} : { cutHeight }), ...(noPlot ? {} : { plot }), ...(noBrief ? {} : { brief }) }
}

// -> { rooms, north, cutHeight, plot, brief } with the rooms checked like any design that comes from outside, or null when they cannot be used
export function fromStoredPlan(value) {
  const wrapped = value !== null && typeof value === 'object' && !Array.isArray(value)
  const rooms = repairSharedOpenings(sanitizeRooms(wrapped ? value.rooms : value))
  if (!rooms) return null
  return { rooms, north: wrapped ? cleanNorth(value.north) : null, cutHeight: wrapped ? cleanCutHeight(value.cutHeight) : null, plot: wrapped ? cleanPlot(value.plot) : null, brief: wrapped ? cleanBrief(value.brief) : null }
}
