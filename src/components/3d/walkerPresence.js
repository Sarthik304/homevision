import { createContext } from 'react'

// Where the person walking through the house is, for things in the scene that react to them (doors that
// swing open as you come up). A ref whose `current` is { active, x, y, z } in world coordinates, written
// every frame by FirstPersonControls; `active` is false when nobody is walking. Null outside the viewer.
export const WalkerPresence = createContext(null)
