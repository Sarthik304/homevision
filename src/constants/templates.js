// Ready-made starter homes: a 1, 2, 3 and 4 BHK on a plot of a usual size, furnished and with its doors and windows, every one
// of them ordinary rooms to change as you like. Written in feet (as plots are), on a grid of rooms that tile the plot exactly,
// and turned into the rooms the store keeps (metres, fresh ids) by `buildTemplate`.
//
//   rooms:    name -> [x1, y1, x2, y2, kind] in feet from the plot's top-left corner (the kind sets its colours and furniture)
//   entrance: [room, wall, where, door kind]: the way in from outside
//   doors:    [room, room, where, door kind]: a door (or open doorway) through the wall two rooms share
//   windows:  [room, wall, where, window kind]
//   `where` is the middle of the opening along the wall, in feet on the plan (x along a top or bottom wall, y along a side).
import { FLOOR_DECK, FLOOR_GREY, FLOOR_KITCHEN, FLOOR_WET, FLOOR_WOOD, WALL_COOL, WALL_WARM, WALL_WET, piece, room } from './initialLayout'
import { doorFields, windowFields } from './openings'
import { FURNITURE_PRESETS } from './furniture'
import { METERS_PER_FOOT } from '../utils/units'
import { nextId } from '../utils/id'

export const TEMPLATES = [
  {
    key: '1bhk',
    bhk: 1,
    title: '1 BHK',
    plot: [20, 30],
    rooms: {
      'Living Room': [0, 0, 20, 12, 'living'],
      Kitchen: [0, 12, 8, 23, 'kitchen'],
      Toilet: [0, 23, 8, 30, 'toilet'],
      Bedroom: [8, 12, 20, 30, 'bedroom'],
    },
    entrance: ['Living Room', 'top', 15, 'main'],
    doors: [
      ['Living Room', 'Kitchen', 4, 'bedroom'],
      ['Living Room', 'Bedroom', 17, 'bedroom'],
      ['Bedroom', 'Toilet', 26.5, 'toilet'],
    ],
    windows: [
      ['Living Room', 'top', 6, 'sliding'],
      ['Living Room', 'left', 7, 'standard'],
      ['Kitchen', 'left', 17, 'standard'],
      ['Toilet', 'bottom', 4, 'standard'],
      ['Bedroom', 'right', 17, 'standard'],
      ['Bedroom', 'right', 25, 'standard'],
    ],
  },
  {
    key: '2bhk',
    bhk: 2,
    title: '2 BHK',
    plot: [30, 40],
    rooms: {
      'Living Room': [0, 0, 15, 14, 'living'],
      Dining: [15, 0, 22, 14, 'dining'],
      Kitchen: [22, 0, 30, 14, 'kitchen'],
      Passage: [0, 14, 30, 18, 'passage'],
      'Bedroom 1': [0, 18, 15, 32, 'bedroom'],
      'Toilet 1': [0, 32, 8, 40, 'toilet'],
      Dressing: [8, 32, 15, 40, 'dressing'],
      'Bedroom 2': [15, 18, 30, 32, 'bedroom'],
      Balcony: [15, 32, 22, 40, 'balcony'],
      'Toilet 2': [22, 32, 30, 40, 'toilet'],
    },
    entrance: ['Living Room', 'top', 4, 'main'],
    doors: [
      ['Living Room', 'Dining', 10.5, 'open'],
      ['Dining', 'Kitchen', 3.5, 'open'],
      ['Living Room', 'Passage', 7.5, 'open'],
      ['Kitchen', 'Passage', 26, 'bedroom'],
      ['Passage', 'Bedroom 1', 11, 'bedroom'],
      ['Passage', 'Bedroom 2', 26, 'bedroom'],
      ['Bedroom 1', 'Toilet 1', 4, 'toilet'],
      ['Bedroom 1', 'Dressing', 11.5, 'open'],
      ['Bedroom 2', 'Balcony', 18.5, 'bedroom'],
      ['Bedroom 2', 'Toilet 2', 26.5, 'toilet'],
    ],
    windows: [
      ['Living Room', 'top', 10, 'sliding'],
      ['Living Room', 'left', 7, 'standard'],
      ['Dining', 'top', 18.5, 'standard'],
      ['Kitchen', 'top', 26, 'standard'],
      ['Kitchen', 'right', 7, 'standard'],
      ['Bedroom 1', 'left', 25, 'standard'],
      ['Toilet 1', 'left', 36, 'standard'],
      ['Dressing', 'bottom', 11.5, 'standard'],
      ['Bedroom 2', 'right', 25, 'standard'],
      ['Toilet 2', 'right', 36, 'standard'],
    ],
  },
  {
    key: '3bhk',
    bhk: 3,
    title: '3 BHK',
    plot: [40, 50],
    rooms: {
      'Bedroom 1': [0, 0, 14, 18, 'bedroom'],
      'Bedroom 2': [14, 0, 27, 18, 'bedroom'],
      'Bedroom 3': [27, 0, 40, 18, 'bedroom'],
      Passage: [0, 18, 40, 22, 'passage'],
      'Toilet 1': [0, 22, 7, 32, 'toilet'],
      Pooja: [7, 22, 14, 32, 'pooja'],
      Dining: [14, 22, 33, 32, 'dining'],
      'Toilet 2': [33, 22, 40, 32, 'toilet'],
      'Living Room': [0, 32, 24, 50, 'living'],
      Kitchen: [24, 32, 40, 44, 'kitchen'],
      Utility: [24, 44, 40, 50, 'utility'],
    },
    entrance: ['Living Room', 'bottom', 10, 'main'],
    doors: [
      ['Passage', 'Bedroom 1', 10, 'bedroom'],
      ['Passage', 'Bedroom 2', 23, 'bedroom'],
      ['Passage', 'Bedroom 3', 36, 'bedroom'],
      ['Passage', 'Toilet 1', 3.5, 'toilet'],
      ['Passage', 'Pooja', 10.5, 'bedroom'],
      ['Passage', 'Dining', 23.5, 'open'],
      ['Passage', 'Toilet 2', 36.5, 'toilet'],
      ['Living Room', 'Dining', 19, 'open'],
      ['Dining', 'Kitchen', 28.5, 'open'],
      ['Living Room', 'Kitchen', 40, 'bedroom'],
      ['Kitchen', 'Utility', 36, 'toilet'],
    ],
    windows: [
      ['Bedroom 1', 'top', 7, 'standard'],
      ['Bedroom 1', 'left', 9, 'standard'],
      ['Bedroom 2', 'top', 20.5, 'sliding'],
      ['Bedroom 3', 'top', 33.5, 'standard'],
      ['Bedroom 3', 'right', 9, 'standard'],
      ['Toilet 1', 'left', 27, 'standard'],
      ['Toilet 2', 'right', 27, 'standard'],
      ['Living Room', 'bottom', 18, 'sliding'],
      ['Living Room', 'left', 41, 'standard'],
      ['Kitchen', 'right', 38, 'standard'],
      ['Utility', 'right', 47, 'standard'],
      ['Utility', 'bottom', 32, 'standard'],
    ],
  },
  {
    key: '4bhk',
    bhk: 4,
    title: '4 BHK',
    plot: [40, 60],
    rooms: {
      'Living Room': [0, 0, 19, 18, 'living'],
      Dining: [19, 0, 28, 18, 'dining'],
      Kitchen: [28, 0, 40, 13, 'kitchen'],
      Utility: [28, 13, 40, 18, 'utility'],
      Passage: [17, 18, 23, 60, 'passage'],
      'Bedroom 1': [0, 18, 17, 34, 'bedroom'],
      'Toilet 1': [0, 34, 8, 42, 'toilet'],
      'Dressing 1': [8, 34, 17, 42, 'dressing'],
      'Bedroom 2': [0, 42, 17, 54, 'bedroom'],
      'Toilet 2': [0, 54, 8, 60, 'toilet'],
      Study: [8, 54, 17, 60, 'study'],
      'Bedroom 3': [23, 18, 40, 34, 'bedroom'],
      'Dressing 3': [23, 34, 32, 42, 'dressing'],
      'Toilet 3': [32, 34, 40, 42, 'toilet'],
      'Bedroom 4': [23, 42, 40, 54, 'bedroom'],
      Pooja: [23, 54, 32, 60, 'pooja'],
      'Toilet 4': [32, 54, 40, 60, 'toilet'],
    },
    entrance: ['Living Room', 'top', 6, 'main'],
    doors: [
      ['Living Room', 'Dining', 3.5, 'open'],
      ['Dining', 'Kitchen', 3.5, 'open'],
      ['Kitchen', 'Utility', 34, 'toilet'],
      ['Living Room', 'Bedroom 1', 8.5, 'bedroom'],
      ['Dining', 'Bedroom 3', 25.5, 'bedroom'],
      ['Dining', 'Passage', 21, 'bedroom'],
      ['Passage', 'Bedroom 2', 48, 'bedroom'],
      ['Passage', 'Study', 57, 'bedroom'],
      ['Passage', 'Bedroom 4', 48, 'bedroom'],
      ['Passage', 'Pooja', 57, 'bedroom'],
      ['Bedroom 1', 'Toilet 1', 4, 'toilet'],
      ['Bedroom 1', 'Dressing 1', 12.5, 'open'],
      ['Bedroom 2', 'Toilet 2', 4, 'toilet'],
      ['Bedroom 3', 'Dressing 3', 27.5, 'open'],
      ['Bedroom 3', 'Toilet 3', 36, 'toilet'],
      ['Bedroom 4', 'Toilet 4', 36, 'toilet'],
    ],
    windows: [
      ['Living Room', 'top', 14, 'sliding'],
      ['Living Room', 'left', 9, 'standard'],
      ['Dining', 'top', 23.5, 'standard'],
      ['Kitchen', 'top', 34, 'standard'],
      ['Kitchen', 'right', 6.5, 'standard'],
      ['Utility', 'right', 15.5, 'standard'],
      ['Bedroom 1', 'left', 26, 'standard'],
      ['Toilet 1', 'left', 38, 'standard'],
      ['Bedroom 2', 'left', 48, 'standard'],
      ['Toilet 2', 'left', 57, 'standard'],
      ['Study', 'bottom', 12.5, 'standard'],
      ['Bedroom 3', 'right', 26, 'standard'],
      ['Toilet 3', 'right', 38, 'standard'],
      ['Bedroom 4', 'right', 48, 'standard'],
      ['Toilet 4', 'right', 57, 'standard'],
    ],
  },
]

// each kind of room's colours (a toilet's tiles, a bedroom's carpet…)
const STYLE = {
  living: [WALL_WARM, FLOOR_WOOD],
  dining: [WALL_WARM, FLOOR_WOOD],
  passage: [WALL_WARM, FLOOR_WOOD],
  dressing: [WALL_WARM, FLOOR_WOOD],
  study: [WALL_WARM, FLOOR_WOOD],
  pooja: [WALL_WARM, FLOOR_WOOD],
  bedroom: [WALL_COOL, FLOOR_GREY],
  kitchen: [WALL_WARM, FLOOR_KITCHEN],
  toilet: [WALL_WET, FLOOR_WET],
  utility: [WALL_WET, FLOOR_WET],
  balcony: [WALL_WARM, FLOOR_DECK],
}

// ---- where the openings are

// the wall of each of two rooms that they share, and where along it their shared stretch runs (feet on the plan)
function sharedWall(a, b) {
  const stretch = (lo1, hi1, lo2, hi2) => [Math.max(lo1, lo2), Math.min(hi1, hi2)]
  if (a[2] === b[0]) return { wallA: 'right', wallB: 'left', span: stretch(a[1], a[3], b[1], b[3]) }
  if (a[0] === b[2]) return { wallA: 'left', wallB: 'right', span: stretch(a[1], a[3], b[1], b[3]) }
  if (a[3] === b[1]) return { wallA: 'bottom', wallB: 'top', span: stretch(a[0], a[2], b[0], b[2]) }
  if (a[1] === b[3]) return { wallA: 'top', wallB: 'bottom', span: stretch(a[0], a[2], b[0], b[2]) }
  return null
}

// 0-1 along `wall` of a room at `rect` for the point `where` (feet on the plan): top and bottom walls run left to right, left and right ones top to bottom
function offsetOn(rect, wall, where) {
  const [x1, y1, x2, y2] = rect
  return wall === 'top' || wall === 'bottom' ? (where - x1) / (x2 - x1) : (where - y1) / (y2 - y1)
}

// ---- furniture

const sizeOf = (type) => {
  const { width, depth } = FURNITURE_PRESETS.find((p) => p.type === type)
  return [width / METERS_PER_FOOT, depth / METERS_PER_FOOT]
}
const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
const OPENING_REACH = 3.5 // feet into the room that an opening keeps clear (a door's swing)

// the patches of the room (feet, from its top-left corner) that its openings need clear
function clearances(rect, walls) {
  const w = rect[2] - rect[0]
  const h = rect[3] - rect[1]
  return walls.map(({ wall, from, to }) => ({
    top: { x: from, y: 0, w: to - from, h: OPENING_REACH },
    bottom: { x: from, y: h - OPENING_REACH, w: to - from, h: OPENING_REACH },
    left: { x: 0, y: from, w: OPENING_REACH, h: to - from },
    right: { x: w - OPENING_REACH, y: from, w: OPENING_REACH, h: to - from },
  }[wall]))
}

// Where an item of `size` goes among `candidates` ([x, y] of its top-left corner): the first spot clear of the patches the doors
// need (`zones`) and of the furniture already in (`items`); failing that, the first clear of the furniture alone; and if there is
// no such spot, nowhere (null: better left out than drawn over the bed).
function place(size, candidates, zones, items) {
  const rectAt = ([x, y]) => ({ x, y, w: size[0], h: size[1] })
  const clearOf = (list) => candidates.find((c) => list.every((t) => !overlaps(rectAt(c), t)))
  const spot = clearOf([...zones, ...items]) ?? clearOf(items)
  return spot ? { at: spot, rect: rectAt(spot) } : null
}

// what goes in a room of this kind: [type, x, y] in feet from its top-left corner; `zones` are the patches its doors need clear
function furnish(kind, w, h, zones) {
  const result = []
  const items = [] // (the rectangles of what is already in)
  const put = (type, candidates) => {
    const spot = place(sizeOf(type), candidates, zones, items)
    if (!spot) return
    result.push([type, ...spot.at])
    items.push(spot.rect)
  }
  const across = (type) => (w - sizeOf(type)[0]) / 2
  if (kind === 'bedroom') {
    const [bedW, bedD] = sizeOf('bed')
    const [wardW, wardD] = sizeOf('wardrobe')
    const along = [across('bed'), 0.5, w - bedW - 0.5]
    put('bed', [...along.map((x) => [x, h - bedD - 0.3]), ...along.map((x) => [x, 0.3])])
    put('wardrobe', [
      [0.3, 0.3],
      [w - wardW - 0.3, 0.3],
      [0.3, h - wardD - 0.3],
      [w - wardW - 0.3, h - wardD - 0.3],
      [0.3, (h - wardD) / 2],
      [w - wardW - 0.3, (h - wardD) / 2],
    ])
  } else if (kind === 'living') {
    const [sofaW, sofaD] = sizeOf('sofa')
    const [tableW, tableD] = sizeOf('table')
    put('sofa', [[across('sofa'), h - sofaD - 0.4], [across('sofa'), 0.4], [w - sofaW - 0.4, h - sofaD - 0.4], [0.4, h - sofaD - 0.4], [w - sofaW - 0.4, 0.4], [0.4, 0.4]])
    put('table', [[across('table'), h - sofaD - 0.4 - tableD - 1.6], [across('table'), sofaD + 0.4 + 1.6], [w - sofaW - tableW - 1, h - sofaD - tableD - 2]])
  } else if (kind === 'dining') {
    const [tableW, tableD] = sizeOf('table')
    const [chair] = sizeOf('chair')
    const tx = across('table')
    const ty = (h - tableD) / 2
    put('table', [[tx, ty]])
    if (w >= 10) {
      put('chair', [[tx - chair - 0.2, ty + 0.5]])
      put('chair', [[tx + tableW + 0.2, ty + 0.5]])
    } else {
      const sideways = [(w - chair) / 2, 0.3, w - chair - 0.3] // (a chair at the table's end moves aside for a doorway next to it)
      put('chair', sideways.map((x) => [x, ty - chair - 0.2]))
      put('chair', sideways.map((x) => [x, ty + tableD + 0.2]))
    }
  }
  return result
}

// ---- building one

// the rooms of the template called `key`, as the store keeps them: metres, new ids each time, doors and windows in place. Null for a key nobody has.
export function buildTemplate(key) {
  const spec = TEMPLATES.find((t) => t.key === key)
  if (!spec) return null
  const rects = spec.rooms
  const built = {}
  const openings = {} // room name -> the walls its doors are on and which stretch of each, for the furniture to keep clear
  Object.entries(rects).forEach(([name, [x1, y1, x2, y2, kind]]) => {
    const [wallColor, floorColor] = STYLE[kind]
    built[name] = room({
      id: nextId(),
      name,
      from: [x1, y1],
      to: [x2, y2],
      wallColor,
      floorColor,
      ...(kind === 'balcony' ? { walls: { top: true, left: true, right: true, bottom: false } } : {}),
    })
    openings[name] = []
  })

  const doorOn = (name, wall, where, doorKind, id) => {
    const fields = doorFields(doorKind, 'ft')
    built[name].doors.push({ id, wall, offset: offsetOn(rects[name], wall, where), ...fields })
    const half = fields.width / METERS_PER_FOOT / 2
    const [x1, y1] = rects[name]
    const origin = wall === 'top' || wall === 'bottom' ? x1 : y1
    openings[name].push({ wall, from: where - origin - half, to: where - origin + half })
  }
  const [entryRoom, entryWall, entryAt, entryKind] = spec.entrance
  doorOn(entryRoom, entryWall, entryAt, entryKind, nextId())
  spec.doors.forEach(([a, b, where, doorKind]) => {
    const { wallA, wallB } = sharedWall(rects[a], rects[b])
    const id = nextId() // (one doorway, listed by both rooms)
    doorOn(a, wallA, where, doorKind, id)
    doorOn(b, wallB, where, doorKind, id)
  })
  spec.windows.forEach(([name, wall, where, windowKind]) => {
    built[name].windows.push({ id: nextId(), wall, offset: offsetOn(rects[name], wall, where), ...windowFields(windowKind, 'ft') })
  })

  Object.entries(rects).forEach(([name, [x1, y1, x2, y2, kind]]) => {
    built[name].furniture = furnish(kind, x2 - x1, y2 - y1, clearances(rects[name], openings[name])).map(([type, x, y]) => piece(nextId(), type, x, y))
  })
  return Object.values(built)
}

// the plot a template stands on, as the store keeps one (metres, its top-left where the rooms' feet grid starts): null for a key nobody has
export function templatePlot(key) {
  const spec = TEMPLATES.find((t) => t.key === key)
  if (!spec) return null
  const [width, height] = spec.plot
  return { x: 0, y: 0, width: width * METERS_PER_FOOT, height: height * METERS_PER_FOOT }
}

// what a card for each template shows: how big the plot is, and how many rooms
export const TEMPLATE_CARDS = TEMPLATES.map(({ key, bhk, title, plot, rooms }) => ({ key, bhk, title, plot, roomCount: Object.keys(rooms).length }))
