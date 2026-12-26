// Ready-made sets of furniture, built only from pieces of the catalogue (constants/furniture.js), and the colour styles they can be put in.
// A set is a short recipe: which kind of room it is for, which way of arranging it (`recipe`, see utils/autoFurnish.js, which decides where
// every piece goes in the room it is given) and the pieces it is made of (`parts`, names from PARTS below). Nothing here knows about a
// particular room. Sets never use people for scale, cars, trees or anything else that stands outside the house.
//
// A piece of a set is a catalogue piece, kept at its catalogue size or made a different size and given a plainer name: a side table is the
// catalogue's table, 45 cm across, called "Side table". Pieces already in a saved design only keep type, label, size and colour, so a set's
// pieces load, draw and print like any other.

import { furnitureKind } from './furniture'

// what each part is: its catalogue piece (`type`), its name, a size when it is not the catalogue's (metres), and `role`, which is what a
// colour style colours it by ('appliance' pieces keep their own colour in every style)
export const PARTS = {
  'bed-double': { type: 'bed', label: 'Bed', role: 'bed' },
  'bed-king': { type: 'bed', label: 'King bed', width: 1.8, role: 'bed' },
  'bed-single': { type: 'bed', label: 'Single bed', width: 1.0, depth: 1.95, height: 0.5, role: 'bed' },
  'side-table': { type: 'table', label: 'Side table', width: 0.45, depth: 0.4, height: 0.5, role: 'table' },
  wardrobe: { type: 'wardrobe', label: 'Wardrobe', role: 'storage' },
  'wardrobe-wide': { type: 'wardrobe', label: 'Wardrobe', width: 1.8, role: 'storage' },
  'wardrobe-small': { type: 'wardrobe', label: 'Wardrobe', width: 0.9, depth: 0.55, role: 'storage' },
  desk: { type: 'table', label: 'Desk', width: 1.2, depth: 0.6, role: 'table' },
  'desk-chair': { type: 'chair', label: 'Chair', role: 'seat' },
  bookshelf: { type: 'wardrobe', label: 'Bookshelf', width: 0.9, depth: 0.35, height: 1.8, role: 'storage' },
  fan: { type: 'ceiling-fan', label: 'Ceiling fan', role: 'appliance' },
  light: { type: 'ceiling-light', label: 'Ceiling light', role: 'appliance' },
  'sofa-3': { type: 'sofa', label: '3-seater sofa', width: 2.1, role: 'seat' },
  'sofa-2': { type: 'sofa', label: '2-seater sofa', width: 1.6, role: 'seat' },
  armchair: { type: 'chair', label: 'Armchair', width: 0.75, depth: 0.75, height: 0.85, role: 'seat' },
  'coffee-table': { type: 'table', label: 'Coffee table', width: 1.0, depth: 0.55, height: 0.42, role: 'table' },
  'coffee-table-small': { type: 'table', label: 'Coffee table', width: 0.8, depth: 0.5, height: 0.42, role: 'table' },
  'tv-unit': { type: 'tv-unit', label: 'TV unit', role: 'storage' },
  'tv-unit-small': { type: 'tv-unit', label: 'TV unit', width: 1.2, role: 'storage' },
  'dining-table-4': { type: 'table', label: 'Dining table', role: 'table' },
  'dining-table-6': { type: 'table', label: 'Dining table', width: 1.6, depth: 0.9, role: 'table' },
  chair: { type: 'chair', label: 'Chair', role: 'seat' },
  counter: { type: 'kitchen-counter', label: 'Kitchen counter', role: 'kitchen' },
  'counter-long': { type: 'kitchen-counter', label: 'Kitchen counter', width: 2.7, role: 'kitchen' },
  'counter-short': { type: 'kitchen-counter', label: 'Kitchen counter', width: 1.5, role: 'kitchen' },
  fridge: { type: 'fridge', label: 'Fridge', role: 'appliance' },
  chimney: { type: 'chimney', label: 'Chimney', role: 'appliance' },
  'washing-machine': { type: 'washing-machine', label: 'Washing machine', role: 'appliance' },
  toilet: { type: 'toilet', label: 'Toilet', role: 'appliance' },
  basin: { type: 'wash-basin', label: 'Wash basin', role: 'appliance' },
  geyser: { type: 'geyser', label: 'Geyser', role: 'appliance' },
  pooja: { type: 'pooja-unit', label: 'Pooja unit', role: 'decor' },
  'small-table': { type: 'table', label: 'Small table', width: 0.6, depth: 0.6, height: 0.5, role: 'table' },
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
  { key: 'bedroom', title: 'Bedroom', use: 'bedroom', recipe: 'bedroom', smaller: 'compact-bedroom', contains: 'Bed, two side tables, wardrobe and a ceiling fan', parts: { beds: ['bed-double', 'bed-single'], sideTables: 2, wardrobes: ['wardrobe', 'wardrobe-small'], extras: [], fan: true } },
  { key: 'compact-bedroom', title: 'Compact bedroom', use: 'bedroom', recipe: 'bedroom', contains: 'Single bed, a side table and a small wardrobe', parts: { beds: ['bed-single'], sideTables: 1, wardrobes: ['wardrobe-small'], extras: [], fan: false } },
  { key: 'master-bedroom', title: 'Master bedroom', use: 'bedroom', recipe: 'bedroom', smaller: 'bedroom', contains: 'King bed, two side tables, a wide wardrobe, a desk with a chair and a ceiling fan', parts: { beds: ['bed-king', 'bed-double'], sideTables: 2, wardrobes: ['wardrobe-wide', 'wardrobe'], extras: ['desk'], fan: true } },
  { key: 'living-room', title: 'Living room', use: 'living', recipe: 'living', smaller: 'compact-living-room', contains: 'Sofa, coffee table, TV unit and a ceiling fan', parts: { sofa: 'sofa-3', armchairs: 0, table: 'coffee-table', tv: 'tv-unit', fan: true } },
  { key: 'compact-living-room', title: 'Compact living room', use: 'living', recipe: 'living', contains: 'A smaller sofa, coffee table and TV unit', parts: { sofa: 'sofa-2', armchairs: 0, table: 'coffee-table-small', tv: 'tv-unit-small', fan: false } },
  { key: 'family-living-room', title: 'Family living room', use: 'living', recipe: 'living', smaller: 'living-room', contains: '3-seater sofa, two armchairs, coffee table, TV unit and a ceiling fan', parts: { sofa: 'sofa-3', armchairs: 2, table: 'coffee-table', tv: 'tv-unit', fan: true } },
  { key: 'dining-for-four', title: 'Dining for four', use: 'dining', recipe: 'dining', smaller: 'dining-for-two', contains: 'Dining table with four chairs and a ceiling fan', parts: { table: 'dining-table-4', chairs: 4, fan: true } },
  { key: 'dining-for-six', title: 'Dining for six', use: 'dining', recipe: 'dining', smaller: 'dining-for-four', contains: 'Bigger dining table with six chairs and a ceiling fan', parts: { table: 'dining-table-6', chairs: 6, fan: true } },
  { key: 'dining-for-two', title: 'Dining for two', use: 'dining', recipe: 'dining', contains: 'Dining table with two chairs', parts: { table: 'dining-table-4', chairs: 2, fan: false } },
  { key: 'kitchen', title: 'Kitchen', use: 'kitchen', recipe: 'kitchen', smaller: 'compact-kitchen', contains: 'Kitchen counter, fridge, chimney and a ceiling light', parts: { counters: ['counter-long', 'counter', 'counter-short'], fridge: true, chimney: true, washingMachine: false, light: true } },
  { key: 'compact-kitchen', title: 'Compact kitchen', use: 'kitchen', recipe: 'kitchen', contains: 'A short counter, fridge and chimney', parts: { counters: ['counter-short'], fridge: true, chimney: true, washingMachine: false, light: false } },
  { key: 'kitchen-with-washer', title: 'Kitchen with washing machine', use: 'kitchen', recipe: 'kitchen', smaller: 'kitchen', contains: 'Kitchen counter, fridge, chimney, washing machine and a ceiling light', parts: { counters: ['counter', 'counter-short'], fridge: true, chimney: true, washingMachine: true, light: true } },
  { key: 'bathroom', title: 'Bathroom', use: 'bathroom', recipe: 'bathroom', contains: 'Toilet, wash basin, geyser and a ceiling light', parts: { toilet: true, basin: true, geyser: true, light: true } },
  { key: 'study-corner', title: 'Study corner', use: 'study', recipe: 'study', contains: 'Desk, chair, bookshelf and a ceiling fan', parts: { desk: 'desk', chair: 'desk-chair', shelf: 'bookshelf', fan: true } },
  { key: 'pooja-corner', title: 'Pooja corner', use: 'pooja', recipe: 'pooja', contains: 'Pooja unit on a wall', parts: { unit: 'pooja' } },
  { key: 'balcony-seating', title: 'Balcony seating', use: 'outdoor', recipe: 'balcony', contains: 'Small table and two chairs', parts: { table: 'small-table', chair: 'chair', chairs: 2 } },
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
