// The house the app opens with: a 3-bedroom apartment (RERA carpet area 1379 sq ft) redrawn from its
// floor plan, which is drawn in feet — so everything below is written in feet and converted to the
// meters the store keeps. The plan's printed widths tile exactly on the grid below (e.g. Bedroom 1
// 11' + Toilet 1 5' + Kitchen 15'3" + Bedroom 2 12' = 43'3"; Living Room 17', Deck 3'9"). Printed
// depths are carpet areas rather than wall-to-wall, so they don't tile; depths follow the drawing's
// own geometry instead, snapped to the nearest quarter foot, which keeps every room flush.
//
// Wall offsets: a door/window `offset` runs 0-1 along its wall in the direction the wall is drawn —
// rect walls left→right (top/bottom) and top→bottom (left/right); an L room's edges run clockwise
// from its top-left corner, so its bottom wall counts from the right and its left wall from the bottom.
import { DEFAULT_L_WALLS } from './lshape'
import { FURNITURE_PRESETS } from './furniture'
import { METERS_PER_FOOT } from '../utils/units'

const ft = (feet) => feet * METERS_PER_FOOT

// the plan's grid lines, in feet from its top-left corner
const X = { left: 0, deck: 3.75, notch: 11, kitchen: 16, dining: 20.75, duct: 24.25, store: 26, bedroom2: 31.25, passage: 35, right: 43.25 }
const Y = { top: 0, wash: 4.5, toilet1: 8.5, bedroom1: 12.75, bedroom3: 16.5, toilet3: 21.5, bottom: 26 }

// where `center` (feet, in plan coordinates) falls along a wall running `start`→`start + length`:
// the 0-1 offset a door/window uses. Computing it from the shared absolute position is what keeps
// both halves of a shared doorway lined up.
const along = (start, length, center) => (center - start) / length

const ALL_WALLS = { top: true, bottom: true, left: true, right: true }
const NO_WALLS = { top: false, bottom: false, left: false, right: false }

export const WALL_WARM = '#f5f0eb'
export const WALL_COOL = '#e8f0fe'
export const WALL_WET = '#eceff1'
export const FLOOR_WOOD = '#c8a882'
export const FLOOR_GREY = '#a0aec0'
export const FLOOR_TILE = '#cfd8dc'
export const FLOOR_WET = '#b0bec5'
export const FLOOR_KITCHEN = '#e0d5c0'
export const FLOOR_DECK = '#c9b48a'

const door = (id, wall, offset, widthFt) => ({ id, wall, offset, width: ft(widthFt) })
const windowOn = (id, wall, offset, widthFt, heightFt) => ({ id, wall, offset, width: ft(widthFt), height: ft(heightFt) })

// a furniture item from a preset, at room-local (xFt, yFt); `size` (feet) overrides the preset's footprint/height
export function piece(id, type, xFt, yFt, size = {}) {
  const { label, width, depth, height, color } = FURNITURE_PRESETS.find((p) => p.type === type)
  return {
    id,
    type,
    label: size.label ?? label,
    x: ft(xFt),
    y: ft(yFt),
    width: size.width != null ? ft(size.width) : width,
    depth: size.depth != null ? ft(size.depth) : depth,
    height: size.height != null ? ft(size.height) : height,
    color,
    rotation: 0,
  }
}

// the finish each floor colour is meant to be: tiles in the wet areas and kitchen, carpet in the grey bedrooms
const FLOOR_FINISH = { [FLOOR_WOOD]: 'wood', [FLOOR_DECK]: 'wood', [FLOOR_GREY]: 'carpet', [FLOOR_TILE]: 'tile', [FLOOR_WET]: 'tile', [FLOOR_KITCHEN]: 'tile' }

// a room spanning the grid from (x1, y1) to (x2, y2)
export function room({ id, name, from, to, ...fields }) {
  return {
    id,
    name,
    shape: 'rect',
    x: ft(from[0]),
    y: ft(from[1]),
    width: ft(to[0] - from[0]),
    height: ft(to[1] - from[1]),
    rotation: 0,
    walls: { ...(fields.shape === 'L' ? DEFAULT_L_WALLS : ALL_WALLS) },
    wallColors: {},
    doors: [],
    windows: [],
    pictures: [],
    interiorWalls: [],
    furniture: [],
    floorMaterial: FLOOR_FINISH[fields.floorColor] ?? 'plain',
    ...fields,
  }
}

// door centers along the plan, shared by both rooms they connect
const WASH_DOOR_AT = 24.4
const STORE_DOOR_AT = 27.575
const BEDROOM2_TOILET_DOOR_AT = 36.5

export const INITIAL_ROOMS = [
  // L-shaped: Toilet 1 fills the notch in its top-right corner
  room({
    id: 1,
    name: 'Bedroom 1',
    shape: 'L',
    from: [X.left, Y.top],
    to: [X.kitchen, Y.bedroom1],
    notchWidth: ft(X.kitchen - X.notch),
    notchHeight: ft(Y.toilet1 - Y.top),
    wallColor: WALL_WARM,
    floorColor: FLOOR_WOOD,
    doors: [door('door-b1-living', 'bottom', 0.1, 3), door('door-b1-toilet1', 'notchH', 0.31, 2.5)],
    windows: [windowOn('win-b1-top', 'top', 0.5, 5.75, 4), windowOn('win-b1-left', 'left', 0.29, 3.25, 4)],
    furniture: [piece('b1-bed', 'bed', 5, 3), piece('b1-wardrobe', 'wardrobe', 0.25, 10.75, { width: 7.25, depth: 1.75 })],
  }),
  // no left/bottom wall of its own — Bedroom 1's notch walls are them
  room({
    id: 2,
    name: 'Toilet 1',
    from: [X.notch, Y.top],
    to: [X.kitchen, Y.toilet1],
    wallColor: WALL_COOL,
    floorColor: FLOOR_TILE,
    walls: { top: true, bottom: false, left: false, right: true },
    windows: [windowOn('win-t1-top', 'top', 0.5, 2, 2)],
  }),
  room({
    id: 3,
    name: 'Wash',
    from: [X.kitchen, Y.top],
    to: [X.store, Y.wash],
    wallColor: WALL_WET,
    floorColor: FLOOR_WET,
    doors: [door('door-wash-kitchen', 'bottom', along(X.kitchen, X.store - X.kitchen, WASH_DOOR_AT), 3)],
    windows: [windowOn('win-wash-kitchen', 'bottom', 0.33, 3.75, 3)],
  }),
  room({
    id: 4,
    name: 'Store',
    from: [X.store, Y.top],
    to: [X.bedroom2, Y.wash],
    wallColor: WALL_WET,
    floorColor: FLOOR_WET,
    doors: [door('door-store-kitchen', 'bottom', along(X.store, X.bedroom2 - X.store, STORE_DOOR_AT), 3)],
  }),
  // open to the dining area below, so no bottom wall; the wash and store doors are the same
  // doorways as above, seen from this side
  room({
    id: 5,
    name: 'Kitchen Dining',
    from: [X.kitchen, Y.wash],
    to: [X.bedroom2, Y.bedroom1],
    wallColor: WALL_WARM,
    floorColor: FLOOR_KITCHEN,
    walls: { top: true, bottom: false, left: true, right: true },
    doors: [
      door('door-wash-kitchen', 'top', along(X.kitchen, X.bedroom2 - X.kitchen, WASH_DOOR_AT), 3),
      door('door-store-kitchen', 'top', along(X.kitchen, X.bedroom2 - X.kitchen, STORE_DOOR_AT), 3),
    ],
  }),
  room({
    id: 6,
    name: 'Bedroom 2',
    from: [X.bedroom2, Y.top],
    to: [X.right, Y.bedroom1],
    wallColor: WALL_COOL,
    floorColor: FLOOR_GREY,
    doors: [
      door('door-b2-passage', 'bottom', along(X.bedroom2, X.right - X.bedroom2, 33.3), 3),
      door('door-b2-toilet2', 'bottom', along(X.bedroom2, X.right - X.bedroom2, BEDROOM2_TOILET_DOOR_AT), 2.5),
    ],
    windows: [windowOn('win-b2-top', 'top', 0.49, 6, 4)],
    furniture: [piece('b2-bed', 'bed', 1, 2), piece('b2-wardrobe', 'wardrobe', 10.2, 1, { width: 1.75, depth: 10 })],
  }),
  // open-plan: the living area has no wall on its top (Bedroom 1's wall and the kitchen above it
  // take care of that) or toward the dining area
  room({
    id: 7,
    name: 'Living Room',
    from: [X.deck, Y.bedroom1],
    to: [X.dining, Y.bottom],
    wallColor: WALL_WARM,
    floorColor: FLOOR_WOOD,
    walls: { top: false, bottom: true, left: true, right: false },
    doors: [
      door('door-living-deck', 'left', along(Y.bedroom1, Y.bottom - Y.bedroom1, 19.3), 6),
      door('door-entry', 'bottom', along(X.deck, X.dining - X.deck, 16.3), 3),
    ],
    furniture: [
      piece('living-sofa', 'sofa', 3.5, 10.5, { width: 6, depth: 2.6 }),
      piece('living-table', 'table', 4.6, 5, { label: 'Coffee table', width: 3.25, depth: 2.25, height: 1.5 }),
    ],
  }),
  room({
    id: 8,
    name: 'Dining',
    from: [X.dining, Y.bedroom1],
    to: [X.bedroom2, Y.toilet3],
    wallColor: WALL_WARM,
    floorColor: FLOOR_WOOD,
    walls: NO_WALLS,
    furniture: [
      piece('dining-table', 'table', 2.1, 2.6, { label: 'Dining table', width: 5, depth: 2.75 }),
      piece('dining-chair-1', 'chair', 2.9, 0.6),
      piece('dining-chair-2', 'chair', 5, 0.6),
      piece('dining-chair-3', 'chair', 2.9, 5.7),
      piece('dining-chair-4', 'chair', 5, 5.7),
    ],
  }),
  room({
    id: 9,
    name: 'Passage',
    from: [X.bedroom2, Y.bedroom1],
    to: [X.passage, Y.bedroom3],
    wallColor: WALL_WARM,
    floorColor: FLOOR_WOOD,
    walls: NO_WALLS,
  }),
  room({
    id: 10,
    name: 'Toilet 2',
    from: [X.passage, Y.bedroom1],
    to: [X.right, Y.bedroom3],
    wallColor: WALL_COOL,
    floorColor: FLOOR_TILE,
    doors: [door('door-b2-toilet2', 'top', along(X.passage, X.right - X.passage, BEDROOM2_TOILET_DOOR_AT), 2.5)],
  }),
  room({
    id: 11,
    name: 'Bedroom 3',
    from: [X.bedroom2, Y.bedroom3],
    to: [X.right, Y.bottom],
    wallColor: WALL_COOL,
    floorColor: FLOOR_GREY,
    doors: [door('door-b3-dining', 'left', along(Y.bedroom3, Y.bottom - Y.bedroom3, 18.3), 3)],
    windows: [windowOn('win-b3-right', 'right', 0.48, 5, 4)],
    furniture: [piece('b3-bed', 'bed', 4.75, 1), piece('b3-wardrobe', 'wardrobe', 0.25, 7.5, { width: 3.75, depth: 1.75 })],
  }),
  room({
    id: 12,
    name: 'Co. Toilet 3',
    from: [X.duct, Y.toilet3],
    to: [X.bedroom2, Y.bottom],
    wallColor: WALL_COOL,
    floorColor: FLOOR_TILE,
    doors: [door('door-toilet3-dining', 'top', along(X.duct, X.bedroom2 - X.duct, 29.6), 3)],
  }),
  room({
    id: 13,
    name: 'Duct',
    from: [X.dining, Y.toilet3],
    to: [X.duct, Y.bottom],
    wallColor: WALL_WET,
    floorColor: FLOOR_WET,
  }),
  // open to the outside, so no walls; the living room reaches it through a wide sliding door
  room({
    id: 14,
    name: 'Deck',
    from: [X.left, Y.bedroom1],
    to: [X.deck, Y.bottom],
    wallColor: WALL_WARM,
    floorColor: FLOOR_DECK,
    walls: NO_WALLS,
    furniture: [piece('deck-chair-1', 'chair', 1.05, 4), piece('deck-chair-2', 'chair', 1.05, 8.5)],
  }),
]

// the middle of the plan, so "add room" starts out looking at the house
export const INITIAL_VIEW_CENTER = { x: ft((X.left + X.right) / 2), y: ft((Y.top + Y.bottom) / 2) }
