// What the "My designs" cards show of a saved design, worked out in the browser from its rooms (nothing of this is stored):
// the floor it is drawn from, how many rooms and floors, and its carpet and built-up area in square metres.
import { fromStoredPlan } from './storedPlan'
import { houseAreas } from './areas'
import { levelCount, levelOf } from '../constants/levels'

// just what PlanThumb needs to draw a room (and so what is kept in memory for each design)
const THUMB_FIELDS = ['id', 'x', 'y', 'width', 'height', 'shape', 'notchWidth', 'notchHeight', 'corners', 'rotation', 'floorColor']
const forThumb = (room) => Object.fromEntries(THUMB_FIELDS.filter((key) => room[key] !== undefined).map((key) => [key, room[key]]))

// `stored` is a design's rooms column: a list of rooms, or { rooms, north }. -> { roomCount, floors, carpet, builtUp, thumb } or
// null when what is stored cannot be read as a plan (the same test opening it makes)
export function summarizeDesign(stored) {
  const plan = fromStoredPlan(stored)
  if (!plan) return null
  try {
    const { rooms } = plan
    const { carpet, builtUp } = houseAreas(rooms)
    const lowest = rooms.length ? Math.min(...rooms.map(levelOf)) : 0 // the floor drawn: the lowest one that has rooms
    return {
      roomCount: rooms.length,
      floors: levelCount(rooms),
      carpet,
      builtUp,
      thumb: rooms.filter((room) => levelOf(room) === lowest).map(forThumb),
    }
  } catch {
    return null
  }
}
