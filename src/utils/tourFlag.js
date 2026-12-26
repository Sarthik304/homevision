// "The first-run tour has been shown", kept in this browser (like the start screen's own mark). Storage can be blocked (private
// window, site data off), so every access is guarded: the tour then simply may show again next visit instead of breaking anything.
export const TOUR_KEY = 'homevision:tour-done'

export function tourSeen() {
  try {
    return localStorage.getItem(TOUR_KEY) === '1'
  } catch {
    return false
  }
}

export function markTourSeen() {
  try {
    localStorage.setItem(TOUR_KEY, '1')
  } catch {
    // not remembered: fine
  }
}
