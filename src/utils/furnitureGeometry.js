// Pure geometry for resizing a furniture item by dragging one of its corners (framework-free).

export const MIN_FURNITURE_SIZE = 0.2 // meters, smallest a furniture item can be resized to

// resizes item's footprint by dragging one corner, keeping the opposite corner fixed. A piece is kept inside its room, or (for a car
// or a tree, see furnitureOutside.js) inside `bounds` ({ left, top, right, bottom }, in the room's own frame) when those are given.
export function resizeFurnitureCorner(item, corner, pointerX, pointerY, roomWidth, roomHeight, bounds = { left: 0, top: 0, right: roomWidth, bottom: roomHeight }) {
  const left = item.x
  const top = item.y
  const right = item.x + item.width
  const bottom = item.y + item.depth

  const clampedX = Math.min(bounds.right, Math.max(bounds.left, pointerX))
  const clampedY = Math.min(bounds.bottom, Math.max(bounds.top, pointerY))

  const movesLeft = corner === 'tl' || corner === 'bl'
  const movesRight = corner === 'tr' || corner === 'br'
  const movesTop = corner === 'tl' || corner === 'tr'
  const movesBottom = corner === 'bl' || corner === 'br'

  const newLeft = movesLeft ? Math.max(bounds.left, Math.min(clampedX, right - MIN_FURNITURE_SIZE)) : left
  const newRight = movesRight ? Math.min(bounds.right, Math.max(clampedX, left + MIN_FURNITURE_SIZE)) : right
  const newTop = movesTop ? Math.max(bounds.top, Math.min(clampedY, bottom - MIN_FURNITURE_SIZE)) : top
  const newBottom = movesBottom ? Math.min(bounds.bottom, Math.max(clampedY, top + MIN_FURNITURE_SIZE)) : bottom

  return { x: newLeft, y: newTop, width: newRight - newLeft, depth: newBottom - newTop }
}
