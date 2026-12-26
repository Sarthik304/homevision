import { create } from 'zustand'
import { DEFAULT_ROOF_MODE, isRoofMode } from '../constants/roof'

// The roof in the 3D view — off, a flat roof, or a terrace (see constants/roof.js). A view preference of the person using the
// browser, not part of any design: it lives in this browser's localStorage by itself (the key below), so it is kept between
// visits, is the same whichever design is open, and is never saved with a design or put in a share link. Storage can be blocked
// or full: then the choice only lasts until the page is closed.
const KEY = 'homevision:roof'

export function readRoofMode() {
  try {
    const mode = JSON.parse(localStorage.getItem(KEY))?.mode
    return isRoofMode(mode) ? mode : DEFAULT_ROOF_MODE
  } catch {
    return DEFAULT_ROOF_MODE
  }
}

function writeRoofMode(mode) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ mode }))
  } catch {
    // not kept: the roof still works until the page is closed
  }
}

const useRoofStore = create((set) => ({
  mode: readRoofMode(), // 'off' | 'roof' | 'terrace'

  setRoofMode: (mode) => {
    if (!isRoofMode(mode)) return
    set({ mode })
    writeRoofMode(mode)
  },
}))

export default useRoofStore
