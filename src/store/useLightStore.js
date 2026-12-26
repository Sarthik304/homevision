import { create } from 'zustand'
import { cleanMinutes } from '../utils/sunModel'
import { readOff, withAll, withRoom, writeOff } from '../utils/roomLights'
import { viewsScope } from '../utils/savedViews'

// How the 3D view is lit, as a way of looking and nothing else: the time of day of the sun, whether shadows are drawn, the Night view,
// and which rooms have their light on at night. Like the roof (store/useRoofStore.js) it belongs to the browser, not to a design: it is
// never saved with a plan, put in a share link or used by the walkthrough's walls and furniture (it only changes how things are lit).
//   time     minutes after midnight (utils/sunModel.js), or null for the light the 3D view has always had; kept in this browser
//   shadows  whether the sun's shadows are drawn (switching them off saves the phone work); kept in this browser
//   night    the Night view; for this visit only, so the 3D view never opens in the dark by surprise
//   off      the rooms switched off in the Night view for the design that is open (`scope`), kept in this browser for each design
const KEY = 'homevision:light'

function readChoices() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY))
    return { time: cleanMinutes(saved?.time), shadows: saved?.shadows !== false }
  } catch {
    return { time: null, shadows: true }
  }
}

function writeChoices({ time, shadows }) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ time, shadows }))
    return true
  } catch {
    return false // (not kept: the choice still works until the page is closed)
  }
}

const initialScope = viewsScope()

const useLightStore = create((set, get) => ({
  ...readChoices(),
  night: false,
  scope: initialScope,
  off: readOff(initialScope),

  // -> true when the browser kept the choice
  setTime: (minutes) => {
    set({ time: cleanMinutes(minutes) })
    return writeChoices(get())
  },
  setShadows: (on) => {
    set({ shadows: Boolean(on) })
    return writeChoices(get())
  },
  setNight: (on) => set({ night: Boolean(on) }),

  // another design is open: its own rooms that are switched off
  openScope: (scope) => {
    if (get().scope === scope) return
    set({ scope, off: readOff(scope) })
  },
  setRoomLight: (roomId, on) => {
    const off = withRoom(get().off, roomId, on)
    set({ off })
    return writeOff(get().scope, off)
  },
  // `roomIds`: every room of the plan (the ones switched off are kept by id, so rooms taken out of the plan are forgotten here)
  setAllRoomLights: (roomIds, on) => {
    const off = withAll(roomIds, on)
    set({ off })
    return writeOff(get().scope, off)
  },
}))

export default useLightStore
