// Walking between floors: which floor you are on and how high the ground is under your feet, given the
// stairs. Heights are metres above the ground floor. Framework-free, for testing.
import { STOREY_HEIGHT, levelElevation } from '../constants/levels'
import { insideRect, stairRampHeight } from './stairs'

// part-way up a flight you still count as being on the floor below; near the top you are on the one above
export const LEVEL_SWITCH = 0.35

export const levelAtHeight = (y, count) => Math.max(0, Math.min(count - 1, Math.floor((y + LEVEL_SWITCH) / STOREY_HEIGHT)))

// The height of the ground at (x, z) for someone whose feet are at height `y`: the surface of a flight
// when they are on one (the one that is nearest their feet, if flights overlap), else the floor of the
// level they are on. `stairs` is allStairs(rooms): [{ level, room, stair, rect }].
export function groundHeightAt(stairs, x, z, y, levelCountTotal) {
  const flights = stairs.filter((s) => insideRect(s.rect, x, z))
  if (flights.length === 0) return levelElevation(levelAtHeight(y, levelCountTotal))
  const heights = flights.map((s) => levelElevation(s.level) + stairRampHeight(s.room, s.stair, x, z))
  return heights.reduce((best, h) => (Math.abs(h - y) < Math.abs(best - y) ? h : best))
}
