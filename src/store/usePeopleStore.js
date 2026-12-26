import { create } from 'zustand'

// Whether the people figures (an adult, a child, put in a plan to judge sizes) are drawn, on the 2D plan and in 3D, and so in what is
// saved from them (the picture, the drawing, the print). It is a way of looking at the plan, not part of it, so it is kept in this
// browser on its own and the figures stay in the plan when they are hidden. They are shown unless it was switched off.
const KEY = 'homevision:hide-people'

function readShown() {
  try {
    return localStorage.getItem(KEY) !== '1'
  } catch {
    return true // (storage is blocked: they are simply shown)
  }
}

const usePeopleStore = create((set) => ({
  showPeople: readShown(),
  setShowPeople: (on) => {
    try {
      if (on) localStorage.removeItem(KEY)
      else localStorage.setItem(KEY, '1')
    } catch {
      /* (not kept this time) */
    }
    set({ showPeople: on })
  },
}))

export default usePeopleStore
