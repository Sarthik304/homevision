// How a stair LOOKS, apart from its shape: three optional fields on a stair, each absent when it is the usual one (so a stair
// from before they existed, and one that has never been styled, look exactly as they always have).
//   finish: 'wood' (usual) | 'concrete' | 'stone' | 'steel'   what the steps (and a solid railing) are made of
//   rail:   'bar' (usual) | 'glass' | 'solid' | 'none'        what runs along the open sides
//   risers: 'closed' (usual) | 'open'                         solid blocks, or thin slabs with air between them
// This file holds the words, the checking and the numbers for each look; the drawing is in utils/stairMeshes.js and
// components/3d/Stairs3D.jsx. Framework-free, for testing.

export const STAIR_FINISHES = ['wood', 'concrete', 'stone', 'steel']
export const STAIR_RAILS = ['bar', 'glass', 'solid', 'none']
export const STAIR_RISERS = ['closed', 'open']

export const DEFAULT_FINISH = 'wood'
export const DEFAULT_RAIL = 'bar'
export const DEFAULT_RISERS = 'closed'

// the fields, with what each may be and what it is when it is not written down
const FIELDS = [
  { key: 'finish', values: STAIR_FINISHES, usual: DEFAULT_FINISH },
  { key: 'rail', values: STAIR_RAILS, usual: DEFAULT_RAIL },
  { key: 'risers', values: STAIR_RISERS, usual: DEFAULT_RISERS },
]

// plain words for the panel
export const FINISH_LABEL = { wood: 'Wood', concrete: 'Concrete', stone: 'Stone', steel: 'Steel' }
export const RAIL_LABEL = { bar: 'Thin bars', glass: 'Glass panels', solid: 'Solid wall', none: 'No railing' }
export const RISERS_LABEL = { closed: 'Solid', open: 'Open (see-through)' }

// what a stair looks like with each field settled: { finish, rail, risers }
export const stairFinish = (stair) => (STAIR_FINISHES.includes(stair?.finish) ? stair.finish : DEFAULT_FINISH)
export const stairRail = (stair) => (STAIR_RAILS.includes(stair?.rail) ? stair.rail : DEFAULT_RAIL)
export const stairRisers = (stair) => (STAIR_RISERS.includes(stair?.risers) ? stair.risers : DEFAULT_RISERS)
export const stairLook = (stair) => ({ finish: stairFinish(stair), rail: stairRail(stair), risers: stairRisers(stair) })

// `stair` with its style fields made sound: one that is not a known value is dropped, and so is one that is the usual
// (so the field is only there when it changes how the stair looks). Everything else is left as it is. A new object.
export function cleanStairStyle(stair) {
  const cleaned = { ...stair }
  FIELDS.forEach(({ key, values, usual }) => {
    if (!(key in cleaned)) return
    if (!values.includes(cleaned[key]) || cleaned[key] === usual) delete cleaned[key]
  })
  return cleaned
}

// Does a stair look like anything but the usual?
export const isStyled = (stair) => FIELDS.some(({ key, usual }) => stairLook(stair)[key] !== usual)

// What each finish looks like. `color` is the steps' colour (null: the theme's own stair colour, which is today's wood); `roughness` and
// `metalness` are the material's; `bar` is the colour of thin bar railings beside it (null: the theme's trim colour, as always); `texture`
// is the picture drawn over the steps, tiled once per `tile` metres (see utils/stairTextures.js).
export const FINISH_LOOK = {
  wood: { color: null, roughness: 1, metalness: 0, bar: null, tile: 1 },
  concrete: { color: '#a3a29c', roughness: 0.95, metalness: 0, bar: '#7d858d', tile: 1 },
  stone: { color: '#b8b1a3', roughness: 0.72, metalness: 0, bar: '#7d858d', tile: 1 },
  steel: { color: '#a0a7ae', roughness: 0.55, metalness: 0.25, bar: '#9aa2aa', tile: 1 },
}

// the glass of a glass railing: a pale see-through panel
export const GLASS_LOOK = { color: '#cfe9f2', opacity: 0.25 }

// the sizes the looks are built to, in metres
export const STAIR_DETAIL = {
  slab: 0.04, // an open step: a thin slab
  landingSlab: 0.12, // an open landing: thicker, and on posts
  post: 0.06, // the posts under an open landing
  stringer: 0.05, // the beam under each long side of an open flight, how wide it is
  stringerDrop: 0.12, // and how far it hangs below the steps at the back of each tread
  wall: 0.06, // a solid railing's thickness
  wallHeight: 0.9, // and how high it stands above the steps
  glassBar: 0.03, // the slim bar along the top of a glass panel
  bar: 0.04, // a thin bar railing's size (as it has always been)
}
