// Ready-made sets of furniture, built only from pieces of the catalogue (constants/furniture.js), and the colour styles they can be put in.
// A set is a short recipe: which kind of room it is for, which way of arranging it (`recipe`, see utils/autoFurnish.js, which decides where
// every piece goes in the room it is given) and the pieces it is made of (`parts`, names from PARTS below). Nothing here knows about a
// particular room. Sets never use people for scale, cars, trees or anything else that stands outside the house.
//
// A piece of a set is a catalogue piece (a double bed, a bedside table, an armchair, a sink unit...) at its catalogue size, or, where the set
// needs a size the catalogue does not have, the same piece made a different size: the 1.5 m sliding-door wardrobe is the catalogue's 2 m one,
// narrowed. Pieces already in a saved design only keep type, label, size and colour, so a set's pieces load, draw and print like any other.

import { furnitureKind } from './furniture'

// what each part is: its catalogue piece (`type`), its name, a size when it is not the catalogue's (metres), and `role`, which is what a
// colour style colours it by ('appliance' pieces, and 'plant', keep their own colour in every style)
export const PARTS = {
  // bedroom
  'bed-double': { type: 'double-bed', label: 'Double bed', role: 'bed' },
  'bed-king': { type: 'king-bed', label: 'King bed', role: 'bed' },
  'bed-single': { type: 'single-bed', label: 'Single bed', role: 'bed' },
  'bedside-table': { type: 'bedside-table', label: 'Bedside table', role: 'table' },
  'wardrobe-wide': { type: 'sliding-wardrobe', label: 'Sliding-door wardrobe', role: 'storage' },
  wardrobe: { type: 'sliding-wardrobe', label: 'Sliding-door wardrobe', width: 1.5, role: 'storage' },
  'wardrobe-small': { type: 'sliding-wardrobe', label: 'Sliding-door wardrobe', width: 0.9, role: 'storage' },
  // study (and the desk of a big bedroom)
  desk: { type: 'desk', label: 'Desk', role: 'table' },
  'desk-small': { type: 'desk', label: 'Desk', width: 1.2, depth: 0.6, role: 'table' },
  'study-chair': { type: 'dining-chair', label: 'Chair', role: 'seat' },
  'office-chair': { type: 'office-chair', label: 'Office chair', role: 'seat' },
  bookcase: { type: 'tall-bookcase', label: 'Tall bookcase', role: 'storage' },
  // lights and fans
  fan: { type: 'ceiling-fan', label: 'Ceiling fan', role: 'appliance' },
  light: { type: 'ceiling-light', label: 'Ceiling light', role: 'appliance' },
  // living room
  'sofa-3': { type: 'sofa', label: '3-seater sofa', role: 'seat' },
  'sofa-2': { type: 'sofa', label: '2-seater sofa', width: 1.6, role: 'seat' },
  armchair: { type: 'armchair', label: 'Armchair', role: 'seat' },
  'coffee-table': { type: 'coffee-table', label: 'Coffee table', role: 'table' },
  'coffee-table-small': { type: 'coffee-table', label: 'Coffee table', width: 0.8, depth: 0.5, role: 'table' },
  'tv-unit': { type: 'tv-unit', label: 'TV unit', role: 'storage' },
  'tv-unit-small': { type: 'tv-unit', label: 'TV unit', width: 1.2, role: 'storage' },
  rug: { type: 'rug', label: 'Rug', role: 'decor' },
  plant: { type: 'indoor-plant', label: 'Indoor plant', role: 'plant' },
  'floor-lamp': { type: 'floor-lamp', label: 'Floor lamp', role: 'appliance' },
  // dining room
  'dining-table-4': { type: 'large-dining-table', label: 'Dining table', width: 1.2, depth: 0.8, role: 'table' },
  'dining-table-6': { type: 'large-dining-table', label: 'Dining table', role: 'table' },
  'dining-chair': { type: 'dining-chair', label: 'Dining chair', role: 'seat' },
  // kitchen: a run of units along a wall is made of these
  'sink-unit': { type: 'sink-unit', label: 'Sink unit', role: 'kitchen' },
  'sink-unit-small': { type: 'sink-unit', label: 'Sink unit', width: 0.9, role: 'kitchen' },
  'counter-1.5': { type: 'kitchen-counter', label: 'Kitchen counter', width: 1.5, role: 'kitchen' },
  cooker: { type: 'cooker', label: 'Cooker', role: 'appliance' },
  'base-cabinet': { type: 'base-cabinet', label: 'Base cabinet', role: 'kitchen' },
  fridge: { type: 'fridge', label: 'Fridge', role: 'appliance' },
  chimney: { type: 'chimney', label: 'Chimney', role: 'appliance' },
  'washing-machine': { type: 'washing-machine', label: 'Washing machine', role: 'appliance' },
  // bathroom
  toilet: { type: 'toilet', label: 'Toilet', role: 'appliance' },
  basin: { type: 'wash-basin', label: 'Wash basin', role: 'appliance' },
  shower: { type: 'shower-enclosure', label: 'Shower enclosure', role: 'appliance' },
  mirror: { type: 'mirror-cabinet', label: 'Mirror cabinet', role: 'appliance' },
  geyser: { type: 'geyser', label: 'Geyser', role: 'appliance' },
  // pooja room and balcony
  pooja: { type: 'pooja-unit', label: 'Pooja unit', role: 'decor' },
  'small-table': { type: 'round-coffee-table', label: 'Small table', width: 0.6, depth: 0.6, height: 0.5, role: 'table' },
}

// the runs of kitchen units along a wall: each is a few ways of putting the same units in a row (a sink unit, a cooker and, in a longer run,
// base cabinets), and each of those is also tried the other way round, so that the cooker can stand clear of a window (the chimney cannot hang
// over one). A sink unit is 1 m high with its tap, so it may not stand in front of a window either (the plan's rule for anything taller than
// the sill): a run that cannot be placed for that is tried again a size down, and last of all as the one-piece counter, which is the height of
// the sill.
export const RUNS = {
  'run-3': [
    ['sink-unit', 'base-cabinet', 'cooker', 'base-cabinet'],
    ['sink-unit', 'base-cabinet', 'base-cabinet', 'cooker'],
    ['sink-unit', 'cooker', 'base-cabinet', 'base-cabinet'],
  ],
  'run-2.4': [['sink-unit', 'base-cabinet', 'cooker'], ['sink-unit', 'cooker', 'base-cabinet']],
  'run-1.8': [['sink-unit', 'cooker']],
  'run-1.5': [['sink-unit-small', 'cooker']],
  // the catalogue's one-piece counter (a sink and a hob in 1.5 m)
  'counter-1.5': [['counter-1.5']],
}

// a part as a piece to place: { type, label, width, depth, height, color, role }, sizes and colour from the catalogue unless the part says otherwise
export function partPiece(name) {
  const part = PARTS[name]
  const kind = part && furnitureKind(part.type)
  if (!kind) return null
  return { type: part.type, label: part.label, width: part.width ?? kind.width, depth: part.depth ?? kind.depth, height: part.height ?? kind.height, color: kind.color, role: part.role }
}

// The sets. `use` is the kind of room (see utils/roomUse.js) the set is made for: the first set of a kind is what Auto-furnish uses in that
// kind of room, and `smaller` is the set it falls back to when this one will not fit. `contains` is said in the list of sets.
export const FURNITURE_SETS = [
  { key: 'bedroom', title: 'Bedroom', use: 'bedroom', recipe: 'bedroom', smaller: 'compact-bedroom', contains: 'Double bed (a single bed in a narrow room), two bedside tables, a sliding-door wardrobe and a ceiling fan', parts: { beds: ['bed-double', 'bed-single'], bedsideTables: 2, wardrobes: ['wardrobe', 'wardrobe-small'], extras: [], fan: true } },
  { key: 'compact-bedroom', title: 'Compact bedroom', use: 'bedroom', recipe: 'bedroom', contains: 'Single bed, a bedside table and a narrow sliding-door wardrobe', parts: { beds: ['bed-single'], bedsideTables: 1, wardrobes: ['wardrobe-small'], extras: [], fan: false } },
  { key: 'master-bedroom', title: 'Master bedroom', use: 'bedroom', recipe: 'bedroom', smaller: 'bedroom', contains: 'King bed, two bedside tables, a wide sliding-door wardrobe, a desk with an office chair and a ceiling fan', parts: { beds: ['bed-king', 'bed-double'], bedsideTables: 2, wardrobes: ['wardrobe-wide', 'wardrobe'], extras: ['desk'], fan: true } },
  { key: 'living-room', title: 'Living room', use: 'living', recipe: 'living', smaller: 'compact-living-room', contains: 'Sofa, coffee table on a rug, TV unit, a ceiling fan and an indoor plant in a corner (the rug and the plant where there is room)', parts: { sofa: 'sofa-3', armchairs: 0, table: 'coffee-table', tv: 'tv-unit', rug: 'rug', beside: null, corner: 'plant', fan: true } },
  { key: 'compact-living-room', title: 'Compact living room', use: 'living', recipe: 'living', contains: 'A smaller sofa, coffee table and TV unit', parts: { sofa: 'sofa-2', armchairs: 0, table: 'coffee-table-small', tv: 'tv-unit-small', rug: null, beside: null, corner: null, fan: false } },
  { key: 'family-living-room', title: 'Family living room', use: 'living', recipe: 'living', smaller: 'living-room', contains: '3-seater sofa, two armchairs, coffee table on a rug, TV unit and a ceiling fan, with a floor lamp by the sofa and an indoor plant in a corner (the rug, lamp and plant where there is room)', parts: { sofa: 'sofa-3', armchairs: 2, table: 'coffee-table', tv: 'tv-unit', rug: 'rug', beside: 'floor-lamp', corner: 'plant', fan: true } },
  { key: 'dining-for-four', title: 'Dining for four', use: 'dining', recipe: 'dining', smaller: 'dining-for-two', contains: 'Dining table with four dining chairs and a ceiling fan', parts: { table: 'dining-table-4', chair: 'dining-chair', chairs: 4, fan: true } },
  { key: 'dining-for-six', title: 'Dining for six', use: 'dining', recipe: 'dining', smaller: 'dining-for-four', contains: 'Bigger dining table with six dining chairs and a ceiling fan', parts: { table: 'dining-table-6', chair: 'dining-chair', chairs: 6, fan: true } },
  { key: 'dining-for-two', title: 'Dining for two', use: 'dining', recipe: 'dining', contains: 'Dining table with two dining chairs', parts: { table: 'dining-table-4', chair: 'dining-chair', chairs: 2, fan: false } },
  { key: 'kitchen', title: 'Kitchen', use: 'kitchen', recipe: 'kitchen', smaller: 'compact-kitchen', contains: 'A run of units along a wall (sink unit and cooker, with base cabinets where there is room), fridge, chimney over the cooker and a ceiling light', parts: { runs: ['run-3', 'run-2.4', 'run-1.8', 'run-1.5', 'counter-1.5'], fridge: true, chimney: true, washingMachine: false, light: true } },
  { key: 'compact-kitchen', title: 'Compact kitchen', use: 'kitchen', recipe: 'kitchen', contains: 'A short run of units (sink unit and cooker), fridge and chimney', parts: { runs: ['run-1.5', 'counter-1.5'], fridge: true, chimney: true, washingMachine: false, light: false } },
  { key: 'kitchen-with-washer', title: 'Kitchen with washing machine', use: 'kitchen', recipe: 'kitchen', smaller: 'kitchen', contains: 'A run of units (sink unit and cooker), fridge, chimney, washing machine and a ceiling light', parts: { runs: ['run-1.8', 'run-1.5', 'counter-1.5'], fridge: true, chimney: true, washingMachine: true, light: true } },
  { key: 'bathroom', title: 'Bathroom', use: 'bathroom', recipe: 'bathroom', smaller: 'compact-bathroom', contains: 'Toilet, wash basin with a mirror cabinet over it, shower enclosure, geyser and a ceiling light', parts: { toilet: true, basin: true, mirror: true, shower: true, geyser: true, light: true } },
  { key: 'compact-bathroom', title: 'Compact bathroom', use: 'bathroom', recipe: 'bathroom', contains: 'Toilet, wash basin, geyser and a ceiling light', parts: { toilet: true, basin: true, mirror: false, shower: false, geyser: true, light: true } },
  { key: 'study-corner', title: 'Study corner', use: 'study', recipe: 'study', smaller: 'compact-study', contains: 'Desk, office chair, tall bookcase and a ceiling fan', parts: { desk: 'desk', chair: 'office-chair', shelf: 'bookcase', fan: true } },
  { key: 'compact-study', title: 'Compact study', use: 'study', recipe: 'study', contains: 'A smaller desk, a chair and a tall bookcase', parts: { desk: 'desk-small', chair: 'study-chair', shelf: 'bookcase', fan: false } },
  { key: 'pooja-corner', title: 'Pooja corner', use: 'pooja', recipe: 'pooja', contains: 'Pooja unit on a wall', parts: { unit: 'pooja' } },
  { key: 'balcony-seating', title: 'Balcony seating', use: 'outdoor', recipe: 'balcony', contains: 'Small table and two chairs, and a plant in a corner where there is room', parts: { table: 'small-table', chair: 'dining-chair', chairs: 2, corner: 'plant' } },
]

export const setNamed = (key) => FURNITURE_SETS.find((set) => set.key === key) ?? null

// the set Auto-furnish starts from in a room used for `use` (null for a room that is not for anything it has a set for)
export const defaultSetFor = (use) => FURNITURE_SETS.find((set) => set.use === use) ?? null

// the sets in the order they are listed for a room used for `use`: those made for that use first, then the others (in the order above)
export function setsFor(use) {
  return [...FURNITURE_SETS.filter((set) => set.use === use), ...FURNITURE_SETS.filter((set) => set.use !== use)]
}

// ---- colour styles

// "As in the catalogue" leaves every piece the colour its catalogue entry has. The others colour pieces by their role, so a room reads as one look
export const STYLES = [
  { key: 'catalogue', title: 'As in the catalogue', colors: {} },
  { key: 'modern', title: 'Modern', colors: { bed: '#5f6b7a', storage: '#363b44', seat: '#7f8fa1', table: '#c8a56a', kitchen: '#7b838c', decor: '#a8864f' } },
  { key: 'traditional', title: 'Traditional', colors: { bed: '#8b5a2b', storage: '#6b3f1d', seat: '#8e2f2a', table: '#a56a35', kitchen: '#9b7650', decor: '#b9772e' } },
  { key: 'minimal', title: 'Minimal', colors: { bed: '#e6e4df', storage: '#d3d1cb', seat: '#bfbcb5', table: '#efede8', kitchen: '#dedbd5', decor: '#cfcdc6' } },
  { key: 'scandinavian', title: 'Scandinavian', colors: { bed: '#dbe4ea', storage: '#e8d5b0', seat: '#a8c0cf', table: '#ecd9b4', kitchen: '#e3e1d8', decor: '#d9c19b' } },
]

export const styleNamed = (key) => STYLES.find((style) => style.key === key) ?? STYLES[0]

// the colour a piece of this role has in `style`: its own when the style does not colour that role
export const styledColor = (style, role, own) => styleNamed(style).colors[role] ?? own
