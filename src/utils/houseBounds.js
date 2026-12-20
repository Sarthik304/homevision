import { allStairs } from './stairs'

// The box round the house on the plan, in metres: every room (by its unrotated box, which is close enough for
// framing) and every stair, since a stair can stand outside the house. null when there is nothing in it.
export function houseBounds(rooms) {
  if (rooms.length === 0) return null
  const bounds = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity }
  const take = (x0, y0, x1, y1) => {
    bounds.minX = Math.min(bounds.minX, x0)
    bounds.maxX = Math.max(bounds.maxX, x1)
    bounds.minY = Math.min(bounds.minY, y0)
    bounds.maxY = Math.max(bounds.maxY, y1)
  }
  rooms.forEach((room) => take(room.x, room.y, room.x + room.width, room.y + room.height))
  allStairs(rooms).forEach(({ rect }) => take(rect.x0, rect.y0, rect.x1, rect.y1))
  return bounds
}
