import { create } from 'zustand'
import { DEFAULT_GRID_STEP, isGridStep } from '../utils/snapGrid'

// The grid on the 2D plan — shown and snapped to, or off — and how fine its steps are. A view preference of the person using the
// browser, not part of any design: it lives in this browser's localStorage by itself (the key below), so it is kept between
// visits, is the same whichever design is open, and is never saved with a design or put in a share link. Storage can be blocked
// or full: then the choice only lasts until the page is closed.
const KEY = 'homevision:grid'

export function readGridPrefs() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY))
    return { on: data?.on === true, step: isGridStep(data?.step) ? data.step : DEFAULT_GRID_STEP }
  } catch {
    return { on: false, step: DEFAULT_GRID_STEP }
  }
}

function writeGridPrefs({ on, step }) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ on, step }))
  } catch {
    // not kept: the grid still works until the page is closed
  }
}

const useGridStore = create((set, get) => ({
  ...readGridPrefs(), // on: boolean, step: 'fine' | 'medium' | 'coarse' (see utils/snapGrid.js)

  toggleGrid: () => {
    set((state) => ({ on: !state.on }))
    writeGridPrefs(get())
  },

  setGridStep: (step) => {
    if (!isGridStep(step)) return
    set({ step })
    writeGridPrefs(get())
  },
}))

export default useGridStore
