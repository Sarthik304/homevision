// The roof over the house in the 3D view. A view choice of the person using the browser (see store/useRoofStore.js), not part
// of any design: nothing here is saved with a plan.
//
// Three ways to look at the top of the house:
//   off      no roof: the house is open from above, so you can see into every room (how the 3D view has always looked)
//   roof     a flat concrete roof over whatever has no room above it, with a low edge
//   terrace  the same roof as a terrace you can use: a tiled floor and a tall wall round the edge
// Wherever a room has another room above it, that room's floor is the roof; only the part left open to the sky gets a roof.
export const ROOF_MODES = [
  { key: 'off', label: 'Off', title: 'No roof: look into the house from above' },
  { key: 'roof', label: 'Flat roof', title: 'A flat concrete roof with a low edge, over the top of the house' },
  { key: 'terrace', label: 'Terrace', title: 'The roof as a terrace: a tiled floor and a tall wall all round the edge' },
]

export const DEFAULT_ROOF_MODE = 'off' // the house starts open, as it always has; the roof is one tap away

export const isRoofMode = (value) => ROOF_MODES.some((mode) => mode.key === value)

// metres: how far the edge wall stands above the roof
export const PARAPET_HEIGHT = { roof: 0.3, terrace: 1.05 }
export const PARAPET_THICKNESS = 0.12 // a half-brick wall

// what the roof is made of; the wall round its edge is painted like the room's outside wall
export const ROOF_COLORS = {
  roof: '#a3a8ab', // a screeded, waterproofed roof
  terrace: '#d1b394', // terrace tiles (the tile pattern tints this)
  parapet: '#e8e2d8', // when a room has no wall colour to match
}

// The roof can be hidden for three reasons, all of which are ways of looking into the house, so the roof gets out of the way by
// itself: the walls are lowered (the dollhouse cut), or only some of the floors are shown (their floors above are gone, and
// so is the point of a roof on top of the shown ones), or the floors are spread apart (the roof would be left hanging where
// the top floor used to be). Returns which one, or null when nothing hides it.
// (Walking through the house is not one: it keeps its ceilings, and always sees the house with its floors together.)
export function roofHiddenBy({ mode, lowered, someFloors, spread = false }) {
  if (mode === 'off') return null
  if (lowered) return 'lowered'
  if (someFloors) return 'floors'
  if (spread) return 'spread'
  return null
}

const NOTES = {
  lowered: 'The roof is hidden while the walls are lowered. Slide Walls to the right to see it.',
  floors: 'The roof is hidden while only some floors are shown. Choose All to see it.',
  spread: 'The roof is hidden while the floors are spread apart. Slide Spread back to Together to see it.',
}

// the words under the Roof control when it is on but not showing (null when it is showing, or off)
export const roofNote = (reason) => NOTES[reason] ?? null
