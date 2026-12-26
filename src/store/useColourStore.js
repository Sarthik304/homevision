import { create } from 'zustand'
import { MAX_FAVOURITES, MAX_RECENT, cleanColourList, normalizeHex, pushColour } from '../utils/paintColours'

// The colours a person has used lately and the ones they keep as favourites. A habit of the person using this browser, not part of
// any design: like the roof choice (see useRoofStore) they live in this browser's localStorage, are the same whichever design is
// open, and are never saved with a design or put in a share link. (They do not follow an account to another computer.) Storage can be
// blocked or full: then they only last until the page is closed.
const KEY = 'homevision:colours'

function read() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY))
    return { recent: cleanColourList(data?.recent, MAX_RECENT), favourites: cleanColourList(data?.favourites, MAX_FAVOURITES) }
  } catch {
    return { recent: [], favourites: [] }
  }
}

function write({ recent, favourites }) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ recent, favourites }))
  } catch {
    // not kept: they still work until the page is closed
  }
}

const useColourStore = create((set, get) => ({
  ...read(),

  // a colour that was used (picked, typed, or chosen from the names)
  addRecent: (hex) => {
    const recent = pushColour(get().recent, hex, MAX_RECENT)
    if (recent === get().recent || recent.join() === get().recent.join()) return
    set({ recent })
    write(get())
  },

  // keeps a colour as a favourite, or lets it go when it already is one; -> true when it is a favourite now
  toggleFavourite: (hex) => {
    const key = normalizeHex(hex)
    if (!key) return false
    const { favourites } = get()
    const kept = favourites.includes(key)
    set({ favourites: kept ? favourites.filter((h) => h !== key) : pushColour(favourites, key, MAX_FAVOURITES) })
    write(get())
    return !kept
  },
}))

export default useColourStore
