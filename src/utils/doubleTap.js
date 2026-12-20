// Telling a double-tap (or double-click) from two separate taps: the second comes soon after the first, and about where it was.
// Pure maths, for testing; the 2D editor uses it for "double-tap empty space, then drag to select rooms".
export const DOUBLE_TAP_MS = 350 // how long after a tap the next one still counts as the second of a pair
export const DOUBLE_TAP_SLOP = 40 // pixels: how far from the first tap the second can land
export const DRAG_STARTS_AFTER = 4 // pixels a press has to travel before it counts as a drag, not a tap

// does `tap` ({ time, x, y }: milliseconds and screen pixels) follow `previous` (the same, or null) closely enough to be its second half?
export function isDoubleTap(previous, tap, { ms = DOUBLE_TAP_MS, slop = DOUBLE_TAP_SLOP } = {}) {
  if (!previous) return false
  const apart = tap.time - previous.time
  return apart >= 0 && apart <= ms && Math.hypot(tap.x - previous.x, tap.y - previous.y) <= slop
}
