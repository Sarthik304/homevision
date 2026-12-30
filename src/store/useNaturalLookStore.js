import { create } from 'zustand'

// The "Natural look" of the 3D view (see utils/naturalLook.js): slight variation, dirt and wear on the surfaces so they look less flat. Like the roof
// (store/useRoofStore.js) it is a way of looking that belongs to the browser, not to a design: it lives in this browser's localStorage (the key
// below), so it is kept between visits, is the same whichever design is open, and is never saved with a design or put in a share link. It starts
// ON. Storage can be blocked or full: then the choice only lasts until the page is closed.
const KEY = 'homevision:natural-look'

export function readNaturalLook() {
  try {
    return JSON.parse(localStorage.getItem(KEY))?.on !== false
  } catch {
    return true
  }
}

function writeNaturalLook(on) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ on }))
    return true
  } catch {
    return false // (not kept: the choice still works until the page is closed)
  }
}

const useNaturalLookStore = create((set) => ({
  on: readNaturalLook(),

  // -> true when the browser kept the choice
  setNaturalLook: (on) => {
    set({ on: Boolean(on) })
    return writeNaturalLook(Boolean(on))
  },
}))

export default useNaturalLookStore
