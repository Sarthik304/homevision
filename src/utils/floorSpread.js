// Looking at one floor at a time, or lifting the floors apart, in the 3D view. Both are ways of looking only: nothing here changes
// the plan, a walk through the house always uses the real stacked floors, and none of it is saved.
import { SLAB_THICKNESS, STOREY_HEIGHT } from '../constants/levels'

export const MAX_SPREAD = 4 // metres: the most the floors are lifted apart (the gap between one floor and the next)
export const SPREAD_STEP = 0.25

// A floor is shown when it is at or below the top floor on show (`shownTop`), and, when only that one floor is wanted, when it is it.
export const floorShown = (level, { shownTop, only }) => level <= shownTop && (!only || level === shownTop)

// how many floors are on show
export const shownCount = (levels, { shownTop, only }) => (only ? 1 : Math.min(levels, shownTop + 1))

// Spreading needs two floors on show to mean anything; with one there is nothing to lift apart.
export const effectiveSpread = (spread, shown) => (shown > 1 && spread > 0 ? spread : 0)

// how much higher a floor stands when the floors are `spread` metres apart
export const liftOf = (level, spread) => level * spread

// the whole house's height, floor to top of the highest wall, with its floors `spread` metres apart
export const spreadHeight = (levels, spread) => levels * STOREY_HEIGHT - SLAB_THICKNESS + (levels - 1) * spread

// the gap as a plain phrase for the slider
export const spreadWords = (spread, formatted) => (spread > 0 ? `${formatted} apart` : 'Together')
