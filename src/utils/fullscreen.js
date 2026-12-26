// Full screen for the walkthrough, through the browser's Fullscreen API (with Safari's older prefixed names). iPhones have no
// full screen for anything but video, so there `fullscreenSupported()` is false and the page offers no button.

const CHANGE_EVENTS = ['fullscreenchange', 'webkitfullscreenchange']

export const fullscreenSupported = (doc = document) => Boolean(doc.fullscreenEnabled || doc.webkitFullscreenEnabled)

// the element that is full screen right now, or null
export const fullscreenElement = (doc = document) => doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null

// asks the browser to show `element` full screen; false when it refused (it has to come from a click or key press)
export async function enterFullscreen(element) {
  const request = element?.requestFullscreen ?? element?.webkitRequestFullscreen
  if (!request) return false
  try {
    await request.call(element)
    return true
  } catch {
    return false
  }
}

export async function leaveFullscreen(doc = document) {
  const leave = doc.exitFullscreen ?? doc.webkitExitFullscreen
  if (!leave || !fullscreenElement(doc)) return
  try {
    await leave.call(doc)
  } catch {
    // (already out of it)
  }
}

// ---- Escape
// In full screen the browser takes Escape for itself and leaves full screen; the page is not told of the key press, and
// outside full screen Escape ends the walk. Some browsers do tell the page as well, and a few tell it just after they have
// left full screen. So that one press of Escape never does both, this notes when full screen was last left, and a press
// that arrives while still in it (or within a moment of leaving it) is the browser's: it is not the walk's to act on.
const SAME_PRESS_MS = 400
let leftAt = -Infinity
if (typeof document !== 'undefined') {
  CHANGE_EVENTS.forEach((type) =>
    document.addEventListener(type, () => {
      if (!fullscreenElement()) leftAt = performance.now()
    })
  )
}

// Whether an Escape press just now was for full screen. If full screen is still on (the browser let the key through without
// acting on it) this leaves it, so the press does something either way.
export function escapeWasForFullscreen(now = performance.now(), doc = document) {
  if (fullscreenElement(doc)) {
    leaveFullscreen(doc)
    return true
  }
  return now - leftAt < SAME_PRESS_MS
}

export { CHANGE_EVENTS as FULLSCREEN_CHANGE_EVENTS }
