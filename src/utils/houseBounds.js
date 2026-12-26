import { allStairs } from './stairs'

// The box round the house on the plan, in metres: every room (by its unrotated box, which is close enough for
// framing) and every stair, since a stair can stand outside the house, and the plot when there is one (the land is part of what
// is looked at). null when there is nothing in it.
export function houseBounds(rooms, plot = null) {
  if (rooms.length === 0 && !plot) return null
  const bounds = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity }
  const take = (x0, y0, x1, y1) => {
    bounds.minX = Math.min(bounds.minX, x0)
    bounds.maxX = Math.max(bounds.maxX, x1)
    bounds.minY = Math.min(bounds.minY, y0)
    bounds.maxY = Math.max(bounds.maxY, y1)
  }
  rooms.forEach((room) => take(room.x, room.y, room.x + room.width, room.y + room.height))
  allStairs(rooms).forEach(({ rect }) => take(rect.x0, rect.y0, rect.x1, rect.y1))
  if (plot) take(plot.x, plot.y, plot.x + plot.width, plot.y + plot.height)
  return bounds
}
