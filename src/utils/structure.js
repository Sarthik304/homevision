// Columns and "load-bearing, do not move" notes: the plan's structural marks. They are the person's own notes, not an engineering check, so nothing
// here blocks or decides anything: it only remembers what was marked, draws it, asks before the marked thing is moved or deleted, and writes it
// down for the architect. Framework-free, for testing.
//   - a column is a small post standing inside a room: the room's `columns`, [{ id, x, y, size?, round? }], x and y being its middle in metres from
//     the room's top-left corner, `size` its side (or its width across, when `round`) and absent when it is the usual 30 cm, `round` only ever true;
//   - a beam is a straight bar under the ceiling between two points inside a room: the room's `beams`, [{ id, x1, y1, x2, y2, width, depth }], the
//     ends in metres from the room's top-left corner, `width` across it and `depth` how far it hangs below the ceiling (a few of these per room);
//   - a wall marked load-bearing: the room's `loadBearing`, { top: true }, by the wall's key (only the walls marked), and for a wall drawn
//     inside a room its own `loadBearing: true`.
// A plan with nothing marked stores nothing (a room with no columns or beams has no such field), so every plan made before this is exactly as it was.
import { getLPolygon, getWallKeys } from '../constants/lshape'
import { getQuadPolygon, quadCornersOf } from '../constants/quad'
import { WALL_HEIGHT, levelCount, levelName, levelOf } from '../constants/levels'
import { darkColors } from '../theme'
import { nextId } from './id'
import { formatLength } from './units'
import { wallTopFor } from './cutaway'
import { boundaryWallName, wallPartners } from './wallHeight'

export const MAX_COLUMNS = 40 // in one room (a limit against nonsense, not a rule of the plan)
export const DEFAULT_COLUMN_SIZE = 0.3 // metres: the side of a column nobody has sized
export const MIN_COLUMN_SIZE = 0.1
export const MAX_COLUMN_SIZE = 1.5

// the sizes offered as buttons (metres): a slim brick column, the usual one, and a big one
export const COLUMN_PRESETS = [
  { key: 'slim', meters: 0.23, cm: '23 cm', inches: '9 in' },
  { key: 'standard', meters: 0.3, cm: '30 cm', inches: '12 in' },
  { key: 'large', meters: 0.45, cm: '45 cm', inches: '18 in' },
]

export const LOAD_BEARING_LABEL = 'Load-bearing — do not move'
// the plain sentence that goes wherever a mark is shown or handed over: it is a note, and somebody qualified has to confirm it
export const LOAD_BEARING_NOTE = 'This is only a note you make on the plan, not an engineering check. An architect or structural engineer must confirm which walls, columns and beams hold the building up before anything is moved or removed.'
export const SHORT_LOAD_BEARING_NOTE = 'Only a note you make, not an engineering check: an architect or structural engineer must confirm it.'

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const isNumber = (value) => typeof value === 'number' && Number.isFinite(value)
const toCentimetre = (metres) => Math.round(metres * 100) / 100

// ---- columns

// a size in metres a column can be built to, to the centimetre; null when there is no usable number
export const cleanColumnSize = (value) => (isNumber(value) ? toCentimetre(Math.min(MAX_COLUMN_SIZE, Math.max(MIN_COLUMN_SIZE, value))) : null)

// how big a column is: its side (its width across, when it is round)
export const columnSize = (column) => cleanColumnSize(column?.size) ?? DEFAULT_COLUMN_SIZE

export const isRoundColumn = (column) => column?.round === true

// the size as text in the plan's unit: "30 cm" for metres, whole inches for feet, yards and inches
export function sizeText(metres, unit) {
  if (unit === 'm') return `${Math.round(metres * 100)} cm`
  const inches = Math.round((metres / 0.0254) * 2) / 2
  return `${inches} in`
}

export const presetLabel = (preset, unit) => (unit === 'm' ? preset.cm : preset.inches)

export const sameSize = (a, b) => Math.abs(a - b) < 0.006

// where a column's middle can be: its whole body stays inside the room's box (a column bigger than the room sits in the middle)
const hold = (value, half, extent) => (extent <= half * 2 ? extent / 2 : Math.min(extent - half, Math.max(half, value)))

// a column kept inside the room it is in
export function holdColumn(room, column) {
  const half = columnSize(column) / 2
  return { ...column, x: hold(column.x, half, room.width), y: hold(column.y, half, room.height) }
}

// the room's columns kept inside it, for a room that has just been made smaller; the same list when none had to move
export function holdColumns(room) {
  const list = room.columns
  if (!Array.isArray(list) || list.length === 0) return list
  const held = list.map((column) => holdColumn(room, column))
  return held.every((column, i) => column.x === list[i].x && column.y === list[i].y) ? list : held
}

// one column from untrusted data, or null; its place is kept inside the room
function cleanColumn(item, room) {
  const size = columnSize(item)
  const half = size / 2
  const x = hold(isNumber(item.x) ? item.x : room.width / 2, half, room.width)
  const y = hold(isNumber(item.y) ? item.y : room.height / 2, half, room.height)
  return {
    id: typeof item.id === 'string' || isNumber(item.id) ? item.id : nextId(),
    x,
    y,
    ...(size === DEFAULT_COLUMN_SIZE ? {} : { size }),
    ...(item.round === true ? { round: true } : {}),
  }
}

// the room's columns as they are kept: only real ones, inside the room, no more than MAX_COLUMNS, each with an id of its own;
// undefined when there are none (nothing is written down for a room with no columns)
export function cleanColumns(list, room) {
  if (!Array.isArray(list)) return undefined
  const seen = new Set()
  const kept = list
    .filter(isObject)
    .slice(0, MAX_COLUMNS)
    .map((item) => {
      const column = cleanColumn(item, room)
      if (seen.has(column.id)) column.id = nextId()
      seen.add(column.id)
      return column
    })
  return kept.length > 0 ? kept : undefined
}

// the corners of a column's square (a round one's outline is its circle), in metres from the room's top-left corner
export function columnBox(column) {
  const half = columnSize(column) / 2
  return { x0: column.x - half, y0: column.y - half, x1: column.x + half, y1: column.y + half }
}

// the room's outline as a list of points in metres from its top-left corner
export function roomOutline(room) {
  if (room.shape === 'L') return getLPolygon(room.width, room.height, room.notchWidth ?? 0, room.notchHeight ?? 0)
  if (room.shape === 'quad') return getQuadPolygon(quadCornersOf(room))
  return [{ x: 0, y: 0 }, { x: room.width, y: 0 }, { x: room.width, y: room.height }, { x: 0, y: room.height }]
}

// whether the point (x, y) is inside the room's outline
export function insideRoom(room, x, y) {
  const points = roomOutline(room)
  let inside = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i]
    const b = points[j]
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}

const boxesTouch = (a, b, gap) => a.x0 < b.x1 + gap && a.x1 > b.x0 - gap && a.y0 < b.y1 + gap && a.y1 > b.y0 - gap

// how far the point (x, y) is from the segment a-b
function distanceToSegment(x, y, a, b) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const lengthSquared = dx * dx + dy * dy
  const t = lengthSquared === 0 ? 0 : Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / lengthSquared))
  return Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy))
}

// Where a new column of `size` can stand: the free spot nearest the middle of the room, clear of the other columns, the furniture and the
// walls drawn inside the room, and wholly inside the room's outline. Falls back to the middle when the room is full.
export function freeColumnSpot(room, size = DEFAULT_COLUMN_SIZE) {
  const half = size / 2
  const middle = { x: room.width / 2, y: room.height / 2 }
  const taken = [
    ...(room.columns ?? []).map(columnBox),
    ...(room.furniture ?? []).map((item) => {
      const reach = (Math.abs(item.width * Math.cos(((item.rotation ?? 0) * Math.PI) / 180)) + Math.abs(item.depth * Math.sin(((item.rotation ?? 0) * Math.PI) / 180))) / 2
      const reachY = (Math.abs(item.width * Math.sin(((item.rotation ?? 0) * Math.PI) / 180)) + Math.abs(item.depth * Math.cos(((item.rotation ?? 0) * Math.PI) / 180))) / 2
      const cx = item.x + item.width / 2
      const cy = item.y + item.depth / 2
      return { x0: cx - reach, y0: cy - reachY, x1: cx + reach, y1: cy + reachY }
    }),
  ]
  const walls = room.interiorWalls ?? []
  const fits = (x, y) => {
    if (![[-half, -half], [half, -half], [half, half], [-half, half], [0, 0]].every(([dx, dy]) => insideRoom(room, x + dx, y + dy))) return false
    const box = { x0: x - half, y0: y - half, x1: x + half, y1: y + half }
    if (taken.some((other) => boxesTouch(box, other, 0.05))) return false
    return !walls.some((wall) => distanceToSegment(x, y, { x: wall.x1, y: wall.y1 }, { x: wall.x2, y: wall.y2 }) < half + (wall.thickness ?? 0.1) / 2 + 0.05)
  }
  const step = 0.25
  const candidates = []
  // a grid that has the middle of the room on it, as far out as the room goes
  const reachX = Math.ceil(room.width / step)
  const reachY = Math.ceil(room.height / step)
  for (let i = -reachX; i <= reachX; i++) {
    for (let j = -reachY; j <= reachY; j++) {
      const x = middle.x + i * step
      const y = middle.y + j * step
      if (x >= half - 1e-9 && x <= room.width - half + 1e-9 && y >= half - 1e-9 && y <= room.height - half + 1e-9) candidates.push({ x, y })
    }
  }
  candidates.sort((a, b) => Math.hypot(a.x - middle.x, a.y - middle.y) - Math.hypot(b.x - middle.x, b.y - middle.y))
  const spot = candidates.find((point) => fits(point.x, point.y)) ?? middle
  return { x: Math.round(spot.x * 100) / 100, y: Math.round(spot.y * 100) / 100 }
}

// a new column for `room`, of `size`, at a free spot
export function newColumn(room, size = DEFAULT_COLUMN_SIZE, id = nextId()) {
  const kept = cleanColumnSize(size) ?? DEFAULT_COLUMN_SIZE
  return { id, ...freeColumnSpot(room, kept), ...(kept === DEFAULT_COLUMN_SIZE ? {} : { size: kept }) }
}

// a copy of a column, a little way along and down from it (kept inside the room), with an id of its own
export function copyOfColumn(room, column, id = nextId()) {
  const step = columnSize(column) + 0.1
  const moved = holdColumn(room, { ...column, x: column.x + step, y: column.y + step })
  const mm = (metres) => Math.round(metres * 1000) / 1000
  return holdColumn(room, { ...column, id, x: mm(moved.x), y: mm(moved.y) })
}

// the column with `patch` put in: a size at the usual one is not written down, nothing but `true` is kept for `round`, and it stays in the room
export function patchedColumn(room, column, patch) {
  const next = { ...column, ...patch }
  const size = cleanColumnSize(next.size)
  delete next.size
  delete next.round
  if (size !== null && size !== DEFAULT_COLUMN_SIZE) next.size = size
  if ((patch.round ?? column.round) === true) next.round = true
  return holdColumn(room, next)
}

// ---- beams

export const MAX_BEAMS = 20 // in one room (a limit against nonsense, not a rule of the plan)
export const DEFAULT_BEAM_WIDTH = 0.23 // metres: across a beam nobody has sized (a brick wall's thickness)
export const DEFAULT_BEAM_DEPTH = 0.3 // metres: how far it hangs below the ceiling
export const MIN_BEAM_WIDTH = 0.1
export const MAX_BEAM_WIDTH = 0.6
export const MIN_BEAM_DEPTH = 0.1
export const MAX_BEAM_DEPTH = 1
export const MIN_BEAM_LENGTH = 0.3 // a bar shorter than this is not a beam

// the sections offered as buttons (metres): the usual one, a deeper one, and a heavy one
export const BEAM_PRESETS = [
  { key: 'standard', width: 0.23, depth: 0.3, cm: '23 × 30 cm', inches: '9 × 12 in' },
  { key: 'deep', width: 0.23, depth: 0.45, cm: '23 × 45 cm', inches: '9 × 18 in' },
  { key: 'heavy', width: 0.3, depth: 0.6, cm: '30 × 60 cm', inches: '12 × 24 in' },
]

const clamped = (value, low, high) => toCentimetre(Math.min(high, Math.max(low, value)))
const toMillimetre = (metres) => Math.round(metres * 1000) / 1000

// a width or a depth in metres a beam can be built to, to the centimetre; null when there is no usable number
export const cleanBeamWidth = (value) => (isNumber(value) ? clamped(value, MIN_BEAM_WIDTH, MAX_BEAM_WIDTH) : null)
export const cleanBeamDepth = (value) => (isNumber(value) ? clamped(value, MIN_BEAM_DEPTH, MAX_BEAM_DEPTH) : null)

export const beamWidth = (beam) => cleanBeamWidth(beam?.width) ?? DEFAULT_BEAM_WIDTH
export const beamDepth = (beam) => cleanBeamDepth(beam?.depth) ?? DEFAULT_BEAM_DEPTH

// how long a beam is, end to end, in metres
export const beamLength = (beam) => Math.hypot(beam.x2 - beam.x1, beam.y2 - beam.y1)

// the section as text in the plan's unit, width first: "23 × 30 cm" for metres, whole and half inches for feet, yards and inches (a section the
// buttons offer is written as its button is: 9 × 18 in)
export function beamSectionText(width, depth, unit) {
  const preset = BEAM_PRESETS.find((p) => sameSize(p.width, width) && sameSize(p.depth, depth))
  if (preset) return unit === 'm' ? preset.cm : preset.inches
  if (unit === 'm') return `${Math.round(width * 100)} × ${Math.round(depth * 100)} cm`
  const inches = (metres) => Math.round((metres / 0.0254) * 2) / 2
  return `${inches(width)} × ${inches(depth)} in`
}

export const beamPresetLabel = (preset, unit) => (unit === 'm' ? preset.cm : preset.inches)
export const isBeamPreset = (beam, preset) => sameSize(beamWidth(beam), preset.width) && sameSize(beamDepth(beam), preset.depth)

// the four corners of the beam as seen from above: a band `width` wide along the line from one end to the other, in metres from the room's top-left
export function beamCorners(beam) {
  const length = beamLength(beam)
  const half = beamWidth(beam) / 2
  const ux = length === 0 ? 1 : (beam.x2 - beam.x1) / length
  const uy = length === 0 ? 0 : (beam.y2 - beam.y1) / length
  const nx = -uy * half
  const ny = ux * half
  return [
    { x: beam.x1 + nx, y: beam.y1 + ny },
    { x: beam.x2 + nx, y: beam.y2 + ny },
    { x: beam.x2 - nx, y: beam.y2 - ny },
    { x: beam.x1 - nx, y: beam.y1 - ny },
  ]
}

// the ends of a beam kept inside the room's box (to the millimetre); the beam's own width and depth are not touched
export function holdBeam(room, beam) {
  const inside = (value, extent) => toMillimetre(Math.min(extent, Math.max(0, value)))
  return { ...beam, x1: inside(beam.x1, room.width), y1: inside(beam.y1, room.height), x2: inside(beam.x2, room.width), y2: inside(beam.y2, room.height) }
}

// one beam slid along as far as it has to go to lie inside the room (so it keeps its length and its slope), or with its ends kept inside it when it
// is longer than the room
function slideBeamIn(room, beam) {
  const slide = (a, b, extent) => {
    const low = Math.min(a, b)
    const high = Math.max(a, b)
    if (high - low > extent) return [Math.min(extent, Math.max(0, a)), Math.min(extent, Math.max(0, b))] // (clamping a number that is inside gives it back)
    const by = low < 0 ? -low : high > extent ? extent - high : 0
    return by === 0 ? [a, b] : [toMillimetre(a + by), toMillimetre(b + by)]
  }
  const [x1, x2] = slide(beam.x1, beam.x2, room.width)
  const [y1, y2] = slide(beam.y1, beam.y2, room.height)
  return { ...beam, x1, y1, x2, y2 }
}

// the room's beams kept inside it, for a room that has just been made smaller (each beam is slid in; one longer than the room is shortened to
// fit): the same list when none had to move; a beam left shorter than a beam can be is taken out
export function holdBeams(room) {
  const list = room.beams
  if (!Array.isArray(list) || list.length === 0) return list
  const held = list.map((beam) => slideBeamIn(room, beam))
  if (held.every((beam, i) => beam.x1 === list[i].x1 && beam.y1 === list[i].y1 && beam.x2 === list[i].x2 && beam.y2 === list[i].y2)) return list
  return held.filter((beam) => beamLength(beam) >= MIN_BEAM_LENGTH - 1e-9)
}

// the same beam, whichever end is called the first
const sameLine = (a, b) => {
  const near = (p, q) => Math.abs(p - q) < 0.01
  const straight = near(a.x1, b.x1) && near(a.y1, b.y1) && near(a.x2, b.x2) && near(a.y2, b.y2)
  const turned = near(a.x1, b.x2) && near(a.y1, b.y2) && near(a.x2, b.x1) && near(a.y2, b.y1)
  return straight || turned
}

// one beam from untrusted data, or null (no four numbers for its ends, or too short to be a beam once its ends are kept inside the room)
function cleanBeam(item, room) {
  if (![item.x1, item.y1, item.x2, item.y2].every(isNumber)) return null
  const held = holdBeam(room, item)
  if (beamLength(held) < MIN_BEAM_LENGTH - 1e-9) return null
  return {
    id: typeof item.id === 'string' || isNumber(item.id) ? item.id : nextId(),
    x1: held.x1,
    y1: held.y1,
    x2: held.x2,
    y2: held.y2,
    width: beamWidth(item),
    depth: beamDepth(item),
  }
}

// The room's beams as they are kept: only real ones (ends that are numbers, inside the room, at least MIN_BEAM_LENGTH long, a sane width and
// depth), each with an id of its own, none on top of another (the same line twice is one beam), no more than MAX_BEAMS; undefined when there are
// none (nothing is written down for a room with no beams)
export function cleanBeams(list, room) {
  if (!Array.isArray(list)) return undefined
  const seen = new Set()
  const kept = []
  list.filter(isObject).forEach((item) => {
    const beam = cleanBeam(item, room)
    if (!beam || kept.length >= MAX_BEAMS || kept.some((other) => sameLine(other, beam))) return
    if (seen.has(beam.id)) beam.id = nextId()
    seen.add(beam.id)
    kept.push(beam)
  })
  return kept.length > 0 ? kept : undefined
}

// how far apart two straight stretches (a-b and c-d) are: 0 when they cross
function segmentGap(a, b, c, d) {
  const turn = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)
  const crosses = turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0
  if (crosses) return 0
  return Math.min(distanceToSegment(a.x, a.y, c, d), distanceToSegment(b.x, b.y, c, d), distanceToSegment(c.x, c.y, a, b), distanceToSegment(d.x, d.y, a, b))
}

const ends = (beam) => [{ x: beam.x1, y: beam.y1 }, { x: beam.x2, y: beam.y2 }]

// whether the point is in the room or on one of its walls
const onOrIn = (room, x, y) => [[0, 0], [1e-4, 0], [-1e-4, 0], [0, 1e-4], [0, -1e-4]].some(([dx, dy]) => insideRoom(room, x + dx, y + dy))

// Where a new beam goes: across the room the long way, wall to wall, about a third of the way across (the middle of the room is where its name is
// written on the plan), clear of the beams that are there already. Walks across the room from there in steps of 25 cm, and on each line takes the
// longest stretch that is wholly in the room (an L-shaped or four-sided room may have a notch in the way). Falls back to the first line that has a
// stretch when the room is full of beams, and to a short beam in the middle of a room with no line long enough. -> { x1, y1, x2, y2 }
export function freeBeamSpot(room, width = DEFAULT_BEAM_WIDTH) {
  const lengthways = room.width >= room.height // (a beam runs along the room's longer side)
  const run = lengthways ? room.width : room.height
  const across = lengthways ? room.height : room.width
  const point = (along, offset) => (lengthways ? { x: along, y: offset } : { x: offset, y: along })
  const samples = []
  for (let along = 0; along < run; along += 0.05) samples.push(Math.round(along * 100) / 100)
  samples.push(run)
  const stretchAt = (offset) => {
    let best = null
    let start = null
    samples.forEach((along, i) => {
      const here = point(along, offset)
      const inside = onOrIn(room, here.x, here.y)
      if (inside && start === null) start = along
      const last = i === samples.length - 1
      if (start !== null && (!inside || last)) {
        const end = inside ? along : samples[i - 1]
        if (!best || end - start > best.end - best.start) best = { start, end }
        start = null
      }
    })
    return best && best.end - best.start >= MIN_BEAM_LENGTH ? best : null
  }
  const step = 0.25
  const first = across / 3
  const offsets = [first]
  // (never right along a wall: the lines stay 30 cm clear of both)
  for (let k = 1; first - k * step >= 0.3 || first + k * step <= across - 0.3; k++) {
    offsets.push(...[first + k * step, first - k * step].filter((offset) => offset >= 0.3 - 1e-9 && offset <= across - 0.3 + 1e-9))
  }
  const others = (room.beams ?? []).map((beam) => ({ ends: ends(beam), width: beamWidth(beam) }))
  const free = (spot) => {
    const [a, b] = ends(spot)
    return others.every((other) => segmentGap(a, b, other.ends[0], other.ends[1]) > (width + other.width) / 2 + 0.05)
  }
  const make = (offset, stretch) => {
    const a = point(stretch.start, offset)
    const b = point(stretch.end, offset)
    return { x1: toMillimetre(a.x), y1: toMillimetre(a.y), x2: toMillimetre(b.x), y2: toMillimetre(b.y) }
  }
  let middle = null
  for (const offset of offsets) {
    const stretch = stretchAt(offset)
    if (!stretch) continue
    const spot = make(offset, stretch)
    middle = middle ?? spot
    if (free(spot)) return spot
  }
  if (middle) return middle
  const half = Math.max(MIN_BEAM_LENGTH, run * 0.6) / 2
  return lengthways
    ? { x1: toMillimetre(Math.max(0, room.width / 2 - half)), y1: toMillimetre(room.height / 2), x2: toMillimetre(Math.min(room.width, room.width / 2 + half)), y2: toMillimetre(room.height / 2) }
    : { x1: toMillimetre(room.width / 2), y1: toMillimetre(Math.max(0, room.height / 2 - half)), x2: toMillimetre(room.width / 2), y2: toMillimetre(Math.min(room.height, room.height / 2 + half)) }
}

// a new beam for `room`, of the section `size` ({ width, depth }, the usual one when none is given), in a free place
export function newBeam(room, size = {}, id = nextId()) {
  const width = cleanBeamWidth(size.width) ?? DEFAULT_BEAM_WIDTH
  const depth = cleanBeamDepth(size.depth) ?? DEFAULT_BEAM_DEPTH
  return { id, ...freeBeamSpot(room, width), width, depth }
}

// a copy of a beam, a little way to one side of it (kept inside the room: the other side when this one has no room), with an id of its own
export function copyOfBeam(room, beam, id = nextId()) {
  const length = beamLength(beam)
  const gap = beamWidth(beam) + 0.15
  const nx = length === 0 ? 0 : (-(beam.y2 - beam.y1) / length) * gap
  const ny = length === 0 ? gap : ((beam.x2 - beam.x1) / length) * gap
  const moved = (sign) => ({ ...beam, id, x1: beam.x1 + sign * nx, y1: beam.y1 + sign * ny, x2: beam.x2 + sign * nx, y2: beam.y2 + sign * ny })
  const fits = (copy) => ['x1', 'x2'].every((key) => copy[key] >= -1e-9 && copy[key] <= room.width + 1e-9) && ['y1', 'y2'].every((key) => copy[key] >= -1e-9 && copy[key] <= room.height + 1e-9)
  const copy = [moved(1), moved(-1)].find(fits) ?? moved(1)
  return holdBeam(room, copy)
}

// The beam with `patch` put in (ends, width, depth): the section kept to what a beam can be, the ends kept inside the room. The same beam
// comes back (not a copy of it) when the change would leave it shorter than a beam can be, so the caller can say why nothing happened.
export function patchedBeam(room, beam, patch) {
  const next = { ...beam, ...patch }
  next.width = beamWidth(next)
  next.depth = beamDepth(next)
  const held = holdBeam(room, next)
  return beamLength(held) < MIN_BEAM_LENGTH - 1e-9 ? beam : held
}

// Where a beam is in 3D, in metres above the floor: it hangs from the ceiling (the top of the full walls), `depth` down. The 3D view's wall cut (see
// cutaway.js) takes the top off it like any wall, and a beam wholly above the cut is gone. -> { bottom, top } or null for a beam that is not there.
export function beamSpan(beam, cut = null) {
  const bottom = WALL_HEIGHT - beamDepth(beam)
  const top = wallTopFor(cut)
  return top - bottom > 0.02 ? { bottom, top } : null
}

// the sentence for a change that would leave a beam too short
export const tooShortBeamText = (unit) => `A beam has to be at least ${formatLength(MIN_BEAM_LENGTH, unit)} long. Move its other end first.`

// ---- walls marked load-bearing

export const isBoundaryLoadBearing = (room, key) => room?.loadBearing?.[key] === true
export const isInteriorLoadBearing = (wall) => wall?.loadBearing === true

// the marks a room is allowed to keep: only for the walls it has (by key), only `true`; undefined when no wall is marked
export function cleanLoadBearing(value, wallKeys) {
  if (!isObject(value)) return undefined
  const marked = wallKeys.filter((key) => value[key] === true)
  return marked.length > 0 ? Object.fromEntries(marked.map((key) => [key, true])) : undefined
}

// the room with its wall `key` marked (or not): the key is simply not there when it is not marked, and the whole field goes when none is
function markOn(room, key, on) {
  const next = { ...(room.loadBearing ?? {}) }
  if (on) next[key] = true
  else delete next[key]
  const { loadBearing: _unused, ...rest } = room // eslint-disable-line no-unused-vars
  return Object.keys(next).length > 0 ? { ...rest, loadBearing: next } : rest
}

// the room without the mark on its wall `key`
export const withoutMark = (room, key) => (isBoundaryLoadBearing(room, key) ? markOn(room, key, false) : room)

// -> { rooms, partners }: the rooms with one of `roomId`'s walls marked (or not) as load-bearing, and the rooms whose walls were marked with it
// because they are the same wall (see wallPartners): a wall two rooms share is one wall, marked in both
export function withBoundaryLoadBearing(rooms, roomId, key, on) {
  const room = rooms.find((r) => r.id === roomId)
  if (!room) return { rooms, partners: [] }
  const partners = wallPartners(rooms, room, key)
  const next = rooms.map((r) => {
    if (r.id === roomId) return markOn(r, key, on)
    const partner = partners.find((p) => p.room.id === r.id)
    return partner ? markOn(r, partner.wallKey, on) : r
  })
  return { rooms: next, partners: partners.map((p) => p.room) }
}

// what to say about a wall a neighbour shares, which is marked in both rooms: "This wall is shared with Kitchen, so it is marked there too."
export const sharedNote = (partners) => (partners.length > 0 ? `This wall is shared with ${partners.map((p) => p.name).join(' and ')}, so it is marked there too.` : '')

// a wall drawn inside a room with its mark put in (or taken off)
export function withInteriorMark(wall, on) {
  const { loadBearing: _unused, ...rest } = wall // eslint-disable-line no-unused-vars
  return on ? { ...rest, loadBearing: true } : rest
}

// what the walls are called when a sentence needs to name one: "the top wall of "Kitchen"", "the wall inside "Kitchen"", "wall 2 inside "Kitchen""
const WALL_WORDS = { top: 'top', bottom: 'bottom', left: 'left', right: 'right', notchV: 'inner side', notchH: 'inner top' }
export const boundaryWallPhrase = (room, key) => `the ${WALL_WORDS[key] ?? key} wall of "${room.name}"`
export function interiorWallPhrase(room, wall) {
  const list = room.interiorWalls ?? []
  return list.length > 1 ? `wall ${list.findIndex((w) => w.id === wall.id) + 1} inside "${room.name}"` : `the wall inside "${room.name}"`
}

// every wall of the room that is marked and still there: [{ kind: 'boundary' | 'interior', key, wall?, name }], the room's own walls first
export function markedWalls(room) {
  const own = getWallKeys(room)
    .filter((key) => isBoundaryLoadBearing(room, key) && room.walls?.[key] !== false)
    .map((key) => ({ kind: 'boundary', key, name: boundaryWallName(key) }))
  const all = room.interiorWalls ?? []
  const inside = all
    .map((wall, i) => ({ kind: 'interior', key: wall.id, wall, name: all.length > 1 ? `Wall inside the room (${i + 1})` : 'Wall inside the room' }))
    .filter(({ wall }) => isInteriorLoadBearing(wall))
  return [...own, ...inside]
}

// ---- asking first (never blocking: the answer is the person's)

// the sentence for moving a marked wall; `target` is { kind: 'boundary', key } or { kind: 'interior', wall }
export function moveQuestion(room, target) {
  const what = target.kind === 'boundary' ? boundaryWallPhrase(room, target.key) : interiorWallPhrase(room, target.wall)
  return `This wall is marked load-bearing (${what}). Move it anyway?`
}

// whether the wall `target` of `room` is marked
export const isMarked = (room, target) => (target.kind === 'boundary' ? isBoundaryLoadBearing(room, target.key) : isInteriorLoadBearing(target.wall))

// true unless the wall is marked and the person says not to move it
export function confirmMove(room, target) {
  if (!isMarked(room, target)) return true
  return typeof window === 'undefined' ? true : window.confirm(moveQuestion(room, target))
}

// the marked walls of these rooms, named, for a sentence about deleting the rooms: [{ room, names: ['top wall', …] }]
export function markedIn(rooms) {
  return rooms
    .map((room) => ({ room, names: markedWalls(room).map((wall) => (wall.kind === 'boundary' ? `${WALL_WORDS[wall.key] ?? wall.key} wall` : wall.name.toLowerCase())) }))
    .filter(({ names }) => names.length > 0)
}

// the sentence to ask before deleting rooms that have walls marked as load-bearing; '' when none has
export function deleteRoomsQuestion(rooms) {
  const marked = markedIn(rooms)
  if (marked.length === 0) return ''
  if (rooms.length === 1) {
    const { room, names } = marked[0]
    return `"${room.name}" has ${names.length === 1 ? 'a wall' : `${names.length} walls`} marked load-bearing (${names.join(', ')}). Delete the room anyway? This can't be undone.`
  }
  return `${marked.length === 1 ? `"${marked[0].room.name}" has` : `${marked.length} of these ${rooms.length} rooms have`} walls marked load-bearing (${marked.map(({ room }) => `"${room.name}"`).join(', ')}). Delete these ${rooms.length} rooms anyway? This can't be undone.`
}

// ---- writing it down for the architect

// the colour the marks are drawn in: a strong orange that reads on the light plan and on the dark one
export const markColour = (color) => (color === darkColors ? '#FFB454' : '#B54708')

// the colour a beam is drawn in on the plan: a purple that reads on both plans and is neither the orange of a load-bearing mark nor the blue of a lowered wall
export const beamColour = (color) => (color === darkColors ? '#B79CF0' : '#6D4AA8')

// one column in words: "30 cm square, 1.2m from the left wall and 2.0m from the top wall" (`columnText` says "column" too)
export function columnDetail(column, unit) {
  return `${sizeText(columnSize(column), unit)} ${isRoundColumn(column) ? 'round' : 'square'}, ${formatLength(column.x, unit)} from the left wall and ${formatLength(column.y, unit)} from the top wall`
}

// one beam in words, from where it starts to where it ends: "23 × 30 cm, 4.0m long, starts 0.0m from the left wall and 2.0m from the top wall, ends …"
export function beamDetail(beam, unit) {
  const place = (x, y) => `${formatLength(x, unit)} from the left wall and ${formatLength(y, unit)} from the top wall`
  return `${beamSectionText(beamWidth(beam), beamDepth(beam), unit)} (wide × deep), ${formatLength(beamLength(beam), unit)} long, under the ceiling, starts ${place(beam.x1, beam.y1)} and ends ${place(beam.x2, beam.y2)}`
}

export const beamText = (beam, unit) => `Beam ${beamDetail(beam, unit)}`

export function columnText(column, unit) {
  return `${sizeText(columnSize(column), unit)} ${isRoundColumn(column) ? 'round' : 'square'} column, ${formatLength(column.x, unit)} from the left wall and ${formatLength(column.y, unit)} from the top wall`
}

// -> [{ room, floor, columns: [{ id, text, detail }], beams: [{ id, text, detail }], walls: [{ key, name, text }] }]: the rooms that have a column, a beam or
// a marked wall, in plan order.
// `floor` is "Ground floor, " in front of a name, but only in a house with more than one floor.
export function structuralNotes(rooms, unit) {
  const several = levelCount(rooms) > 1
  return rooms
    .map((room) => {
      const columns = (room.columns ?? []).map((column) => ({ id: column.id, text: columnText(column, unit), detail: columnDetail(column, unit) }))
      const beams = (room.beams ?? []).map((beam) => ({ id: beam.id, text: beamText(beam, unit), detail: beamDetail(beam, unit) }))
      const walls = markedWalls(room).map((wall) => {
        const length = wall.kind === 'interior' ? Math.hypot(wall.wall.x2 - wall.wall.x1, wall.wall.y2 - wall.wall.y1) : null
        return { key: wall.key, name: wall.name, text: `${wall.name}${length === null ? '' : `, ${formatLength(length, unit)} long`}: marked load-bearing, do not move` }
      })
      return { room, floor: several ? `${levelName(levelOf(room))}, ` : '', columns, beams, walls }
    })
    .filter(({ columns, beams, walls }) => columns.length > 0 || beams.length > 0 || walls.length > 0)
}

// how many columns, beams and marked walls the plan has, for a sentence or a count: { columns, beams, walls }
export function structureCounts(rooms) {
  return {
    columns: rooms.reduce((n, room) => n + (room.columns ?? []).length, 0),
    beams: rooms.reduce((n, room) => n + (room.beams ?? []).length, 0),
    walls: rooms.reduce((n, room) => n + markedWalls(room).length, 0),
  }
}
