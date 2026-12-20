import { createContext } from 'react'

// Whether anybody is walking through the house, for things in the scene that behave differently then (doors: every
// door is shown open in the orbit view, but shut until you open it while you walk). A ref whose `current` is
// { active, x, y, z } in world coordinates, written every frame by FirstPersonControls; `active` is false when nobody
// is walking. Null outside the viewer.
export const WalkerPresence = createContext(null)

// The doors opened so far in this walk: { open: a Set of door ids }. Null outside the viewer.
export const DoorStates = createContext(null)
