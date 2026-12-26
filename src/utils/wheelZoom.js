// Zooming the 2D plan with the mouse wheel or the trackpad. The size of a zoom follows how far the wheel really turned, so one notch of a
// mouse wheel is a gentle step (about the same as the zoom buttons) and a trackpad, which sends many small events, zooms smoothly
// instead of taking a big step for each one. A pinch on a trackpad arrives as a wheel with the Ctrl key down and is a little livelier.
// A single gesture also never goes past the "fits the screen" zoom, and never zooms by more than GESTURE_REACH times in all, however
// fast the wheel is spun: it stops there, and a short pause lets the next gesture go on.
// Framework-free, for testing.

const LINE_PIXELS = 16 // a wheel that counts in lines (some browsers, some mice)
const PAGE_PIXELS = 400 // ...or in pages
const MOST_PIXELS = 100 // one event never counts for more than this (a notch is about 100, some mice send 400 or more)
const WHEEL_RATE = 0.0015 // zoom factor = e^(-pixels * rate): 100 pixels (one notch) is about 16%
const PINCH_RATE = 0.01 // a trackpad pinch sends small numbers (a few pixels at a time), so each counts for more
export const GESTURE_PAUSE_MS = 300 // wheel events closer together than this are one gesture
export const GESTURE_REACH = 2.5 // one gesture zooms by at most this many times, in or out (300% goes to 120%, not to 64%)

// how much one wheel event zooms the plan by: more than 1 zooms in, less than 1 zooms out
export function wheelZoomFactor({ deltaY = 0, deltaMode = 0, ctrlKey = false } = {}) {
  if (!Number.isFinite(deltaY)) return 1
  const pixels = deltaY * (deltaMode === 1 ? LINE_PIXELS : deltaMode === 2 ? PAGE_PIXELS : 1)
  const limited = Math.max(-MOST_PIXELS, Math.min(MOST_PIXELS, pixels))
  return Math.exp(-limited * (ctrlKey ? PINCH_RATE : WHEEL_RATE))
}

// Keeps one gesture within bounds. `fit` is the zoom at which the whole plan fits the screen, `from` the zoom before this event.
// `gesture` is { at, side, start } kept between events (null at the start): `side` is which side of `fit` the gesture began on (1 closer
// in, -1 further out, 0 exactly at it) and `start` the zoom it began at.
// -> { scale, gesture }: the zoom to use, and the gesture to pass back with the next event
export function holdAtFit({ scale, from, fit, gesture, now }) {
  const sameGesture = gesture && now - gesture.at < GESTURE_PAUSE_MS
  const side = sameGesture ? gesture.side : Math.sign(Math.round((from - fit) * 1e6) / 1e6)
  const start = sameGesture ? gesture.start : from
  let held = scale
  if (side > 0) held = Math.max(held, fit)
  else if (side < 0) held = Math.min(held, fit)
  held = Math.min(start * GESTURE_REACH, Math.max(start / GESTURE_REACH, held))
  return { scale: held, gesture: { at: now, side, start } }
}
