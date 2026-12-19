// Walking between floors: which floor you are on and how high the ground is under your feet, given the
// stairs. Heights are metres above the ground floor. Framework-free, for testing.
import { STOREY_HEIGHT, levelElevation } from '../constants/levels'
import { heightOnFlights } from './stairs'

// part-way up a flight you still count as being on the floor below; near the top you are on the one above
export const LEVEL_SWITCH = 0.35

export const levelAtHeight = (y, count) => Math.max(0, Math.min(count - 1, Math.floor((y + LEVEL_SWITCH) / STOREY_HEIGHT)))

// The height of the ground at (x, z) for someone whose feet are at height `y`: the surface of a flight
// when they are on one (the one that is nearest their feet, if flights overlap), else the floor of the
// level they are on. `stairs` is allStairs(rooms): [{ level, room, stair, rect, flights }].
export function groundHeightAt(stairs, x, z, y, levelCountTotal) {
  const heights = []
  stairs.forEach((s) => {
    const at = s.unturn ? s.unturn(x, z) : { x, y: z } // (a stair in a turned room is worked out in the room's own frame)
    const onStair = heightOnFlights(s.flights, at.x, at.y)
    if (onStair !== null) heights.push(levelElevation(s.level) + onStair)
  })
  if (heights.length === 0) return levelElevation(levelAtHeight(y, levelCountTotal))
  return heights.reduce((best, h) => (Math.abs(h - y) < Math.abs(best - y) ? h : best))
}
