// How thick the walls are, framework-free for testing.
//
// A wall is as thick as the room that builds it says: `room.wallThickness` for the walls that face outdoors, and
// `room.innerWallThickness` for the stretches of its walls that a neighbouring room shares (a wall between two rooms).
// A room with no `innerWallThickness` builds its shared walls as thick as its outside ones, which is how every plan was
// drawn before this setting existed, so a plan that never set either looks and measures exactly as it did. The walls
// drawn inside a room (partitions) each carry their own `thickness`.
//
// "Outer walls" and "Inner walls" in the sidebar set these for every room at once (see withPlanThickness), so the setting
// travels with the rooms: saved designs, links, files, undo and the unsaved-changes check all see it with no extra field.
// Turned and four-sided rooms are built as one slab per wall, so they use their outside thickness all round.

export const OUTER_WALL_THICKNESS = 0.23 // metres: a 9 in (230 mm) brick wall, the usual outside wall
export const PARTITION_THICKNESS = 0.115 // metres: a 4.5 in (115 mm) brick wall, the usual partition
export const MIN_WALL_THICKNESS = 0.05
export const MAX_WALL_THICKNESS = 0.6

const SAME = 0.002 // metres: two thicknesses this close count as the same one (9 in is 1.4 mm off the 230 mm wall)
const isNumber = (value) => typeof value === 'number' && Number.isFinite(value)

export const sameThickness = (a, b) => Math.abs(a - b) < SAME

// a thickness a person (or a file) gave, kept inside what can be built; undefined when it is not a number at all
export function cleanThickness(value) {
  return isNumber(value) ? Math.min(MAX_WALL_THICKNESS, Math.max(MIN_WALL_THICKNESS, value)) : undefined
}

// the walls of a room that face outdoors (and every wall of a turned or four-sided room)
export function outerThickness(room) {
  return isNumber(room?.wallThickness) ? room.wallThickness : OUTER_WALL_THICKNESS
}

// the stretches of a room's walls that another room shares
export function sharedThickness(room) {
  return isNumber(room?.innerWallThickness) ? room.innerWallThickness : outerThickness(room)
}

// a wall drawn inside a room
export function partitionThickness(wall) {
  return isNumber(wall?.thickness) ? wall.thickness : PARTITION_THICKNESS
}

// the one value all of `values` agree on, or null when they differ (or there are none)
function agreed(values) {
  if (values.length === 0) return null
  return values.every((v) => sameThickness(v, values[0])) ? values[0] : null
}

// -> { outer, inner } for the whole plan: the thickness every outside wall has, and the one every inner wall has (the walls
// between rooms and the partitions inside them) — each null where the walls differ ("mixed"). An empty plan reads as the usual.
export function planThickness(rooms) {
  if (rooms.length === 0) return { outer: OUTER_WALL_THICKNESS, inner: OUTER_WALL_THICKNESS }
  return {
    outer: agreed(rooms.map(outerThickness)),
    inner: agreed([...rooms.map(sharedThickness), ...rooms.flatMap((room) => (room.interiorWalls ?? []).map(partitionThickness))]),
  }
}

// `room` with its outside walls `outer` thick and its shared walls `shared` thick. A thickness that is the usual one is not
// written down (the room is as an old plan's rooms are), and a shared one that is the outside one follows it.
function withThickness(room, outer, shared) {
  const rest = { ...room }
  delete rest.wallThickness
  delete rest.innerWallThickness
  const outerNow = sameThickness(outer, OUTER_WALL_THICKNESS) ? OUTER_WALL_THICKNESS : outer
  return {
    ...rest,
    ...(outerNow === OUTER_WALL_THICKNESS ? {} : { wallThickness: outerNow }),
    ...(sameThickness(shared, outerNow) ? {} : { innerWallThickness: shared }),
  }
}

// The rooms with every outside wall `outer` thick and/or every inner wall (the walls between rooms, and the partitions drawn
// inside them) `inner` thick, in metres, kept inside what can be built; one you leave out stays as it was. A room that already
// has the thickness is handed back as it was, so the plan only redraws what changed.
export function withPlanThickness(rooms, { outer, inner } = {}) {
  const outerTo = outer === undefined ? undefined : cleanThickness(outer)
  const innerTo = inner === undefined ? undefined : cleanThickness(inner)
  return rooms.map((room) => {
    // changing only the outside thickness must not drag the walls between rooms along with it: they stay where they were
    const built = withThickness(room, outerTo ?? outerThickness(room), innerTo ?? sharedThickness(room))
    const partitions = innerTo === undefined ? room.interiorWalls : (room.interiorWalls ?? []).map((wall) => (wall.thickness === innerTo ? wall : { ...wall, thickness: innerTo }))
    const unchanged =
      built.wallThickness === room.wallThickness &&
      built.innerWallThickness === room.innerWallThickness &&
      (partitions === room.interiorWalls || partitions.every((wall, i) => wall === room.interiorWalls[i]))
    return unchanged ? room : { ...built, ...(partitions === undefined ? {} : { interiorWalls: partitions }) }
  })
}

// `room` with all of its own walls, outside and shared, `meters` thick (what typing a thickness for one room does)
export function withRoomThickness(room, meters) {
  const to = cleanThickness(meters)
  if (to === undefined) return room
  const built = withThickness(room, to, to)
  return built.wallThickness === room.wallThickness && built.innerWallThickness === room.innerWallThickness ? room : built
}

// how thick a new partition wall in `room` starts: the usual 4.5 in, unless the room's shared walls were set to something else
// (a plan whose inner walls are all 12 in gets 12 in partitions too)
export function newPartitionThickness(room) {
  const shared = sharedThickness(room)
  return sameThickness(shared, OUTER_WALL_THICKNESS) ? PARTITION_THICKNESS : shared
}

// The thickness fields a new room (or a floor's copy) starts with: what the rooms already there agree on, so a room added
// to a plan whose walls were all set to 12 in has 12 in walls too. Nothing at all while they differ, or are the usual.
export function newRoomThickness(rooms) {
  const outer = agreed(rooms.map(outerThickness))
  const inner = agreed(rooms.map(sharedThickness))
  const fields = {}
  if (outer !== null && !sameThickness(outer, OUTER_WALL_THICKNESS)) fields.wallThickness = outer
  if (inner !== null && !sameThickness(inner, outer ?? OUTER_WALL_THICKNESS)) fields.innerWallThickness = inner
  return fields
}

// ---- saying it in words, in the plan's units: feet, yards and inches plans think in inches, metre plans in centimetres
const IMPERIAL = (unit) => unit !== 'm'
const METRES_PER_INCH = 0.0254

// to the nearest `step` when within `near` of one (so the usual 230 mm wall reads "9 in", not "9.1 in"), else to a tenth
function nicely(value, step, near) {
  const snapped = Math.round(value / step) * step
  return String(Math.abs(snapped - value) <= near ? snapped : Math.round(value * 10) / 10)
}

// "9 in", "4.5 in", "23 cm", "11.5 cm"
export function thicknessText(meters, unit) {
  return IMPERIAL(unit) ? `${nicely(meters / METRES_PER_INCH, 0.5, 0.1)} in` : `${nicely(meters * 100, 0.5, 0.15)} cm`
}

// "9 in · 23 cm": both, for people who read one and measure in the other
export function thicknessBoth(meters) {
  return `${thicknessText(meters, 'in')} · ${thicknessText(meters, 'm')}`
}

// the sizes offered as buttons: [{ meters, label }]
export function thicknessPresets(unit) {
  const sizes = IMPERIAL(unit) ? [4.5, 6, 9, 12].map((inches) => Math.round(inches * METRES_PER_INCH * 10000) / 10000) : [0.1, 0.115, 0.2, 0.23]
  return sizes.map((meters) => ({ meters, label: thicknessText(meters, unit) }))
}
