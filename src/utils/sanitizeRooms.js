import { nextId } from './id'
import { L_WALL_KEYS, RECT_WALL_KEYS } from '../constants/lshape'
import { FLOOR_MATERIAL_KEYS } from '../constants/floors'
import { MAX_LEVELS } from '../constants/levels'
import { clampStair } from './stairs'
import { DEFAULT_SILL, DOOR_PRESETS, WINDOW_PRESETS } from '../constants/openings'
import { cleanWallHeight } from './wallHeight'
import { cleanColourNames } from './paintColours'
import { cleanWallFinish } from '../constants/wallFinishes'
import { cleanPaintFinish } from '../constants/paintFinishes'
import { cleanBeams, cleanColumns, cleanLoadBearing } from './structure'
import { EMBEDDED_IMAGE, cleanBoundaryPapers, cleanInteriorPapers, limitPapers } from './wallPapers'

// Designs come back from the database (or a share link) as untrusted JSON. A hand-edited or old
// row with a missing array or a NaN size would crash the editor or the 3D view, and a picture
// whose "src" is a web address would make every viewer's browser fetch it. This keeps what is
// valid exactly as it is and replaces only what would break something.
const MAX_ROOMS = 200
const MAX_NAME_LENGTH = 80
const MIN_SIZE = 0.5 // meters
const MAX_SIZE = 500
export const MAX_COORD = 5000
const HEX_COLOR = /^#[0-9a-f]{3,8}$/i
// (only images embedded in the design itself — never an address the viewer's browser would go and fetch: see EMBEDDED_IMAGE in wallPapers.js)

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
// a map of wall -> colour with only its colours kept (anything else is the room's colour again); null when none is left
const colourMap = (value) => {
  const kept = isObject(value) ? Object.entries(value).filter(([, hex]) => typeof hex === 'string' && HEX_COLOR.test(hex)) : []
  return kept.length > 0 ? Object.fromEntries(kept) : null
}
const isNumber = (value) => typeof value === 'number' && Number.isFinite(value)
const objects = (value) => (Array.isArray(value) ? value.filter(isObject) : [])

const numberIn = (value, min, max, fallback) => (isNumber(value) ? Math.min(max, Math.max(min, value)) : fallback)
const colorOr = (value, fallback) => (typeof value === 'string' && HEX_COLOR.test(value) ? value : fallback)
const idOr = (value) => (typeof value === 'string' || isNumber(value) ? value : nextId())
const wallOr = (value, keys) => (keys.includes(value) ? value : 'top')
// `target[key] = value`, or the field is not there at all when `value` is empty
const keep = (target, key, value) => {
  if (value) target[key] = value
  else delete target[key]
}

// shared by doors, windows, pictures and furniture-like items that sit along a wall
function cleanOpening(item, { height = false } = {}) {
  return {
    ...item,
    id: idOr(item.id),
    offset: numberIn(item.offset, 0, 1, 0.5),
    width: numberIn(item.width, 0.1, MAX_SIZE, 0.9),
    ...(height ? { height: numberIn(item.height, 0.1, MAX_SIZE, 1.2) } : {}),
  }
}

// the preset a door or window was made from, when it is one we still have (else it is a plain door or window)
const presetOr = (value, presets) => (presets.some((p) => p.key === value) ? value : undefined)

// a door: the opening, and whether it opens the other way (only ever true; absent means the usual way)
function cleanDoor(door) {
  const { flip, preset, ...rest } = cleanOpening(door)
  return { ...rest, ...(presetOr(preset, DOOR_PRESETS) ? { preset } : {}), ...(flip === true ? { flip: true } : {}) }
}

// a window: the opening and its height, how far up the wall it starts (absent means the usual 3 ft) and its preset
function cleanWindow(win) {
  const { sill, preset, ...rest } = cleanOpening(win, { height: true })
  return { ...rest, ...(presetOr(preset, WINDOW_PRESETS) ? { preset } : {}), ...(isNumber(sill) ? { sill: numberIn(sill, 0, MAX_SIZE, DEFAULT_SILL) } : {}) }
}

function cleanPictures(list, { wallKeys }) {
  return objects(list)
    .filter((p) => typeof p.src === 'string' && EMBEDDED_IMAGE.test(p.src))
    .map((p) => ({
      ...cleanOpening(p, { height: true }),
      ...(wallKeys ? { wall: wallOr(p.wall, wallKeys) } : {}),
      bottom: numberIn(p.bottom, 0, MAX_SIZE, 1.2),
    }))
}

function cleanInteriorWall(wall) {
  const { height, color, frontColor, backColor, loadBearing, papers, ...rest } = wall
  const wallpapers = cleanInteriorPapers(papers)
  return {
    ...rest,
    // a wallpaper on each face, only real ones; the field is not there when the wall has none
    ...(wallpapers ? { papers: wallpapers } : {}),
    // a wall marked load-bearing keeps the mark; anything but `true` is no mark, and nothing is written down
    ...(loadBearing === true ? { loadBearing: true } : {}),
    ...(typeof color === 'string' && HEX_COLOR.test(color) ? { color } : {}),
    ...(typeof frontColor === 'string' && HEX_COLOR.test(frontColor) ? { frontColor } : {}),
    ...(typeof backColor === 'string' && HEX_COLOR.test(backColor) ? { backColor } : {}),
    // a lower wall keeps its height; anything else (no number, or as high as walls are) is the usual full height, which is not written down
    ...(cleanWallHeight(height) === null ? {} : { height: cleanWallHeight(height) }),
    id: idOr(wall.id),
    x1: numberIn(wall.x1, -MAX_COORD, MAX_COORD, 0),
    y1: numberIn(wall.y1, -MAX_COORD, MAX_COORD, 0),
    x2: numberIn(wall.x2, -MAX_COORD, MAX_COORD, 1),
    y2: numberIn(wall.y2, -MAX_COORD, MAX_COORD, 0),
    thickness: numberIn(wall.thickness, 0.02, 1, 0.1),
    doors: objects(wall.doors).map(cleanDoor),
    windows: objects(wall.windows).map(cleanWindow),
    pictures: cleanPictures(wall.pictures, {}),
  }
}

// a piece of furniture; its name (a custom item's is typed by the person) and colour are kept to text and a colour, as an old piece may
// have had neither
function cleanFurniture(item) {
  return {
    ...item,
    id: idOr(item.id),
    ...(typeof item.type === 'string' && item.type.length <= MAX_NAME_LENGTH ? {} : { type: 'item' }),
    label: typeof item.label === 'string' ? item.label.slice(0, MAX_NAME_LENGTH) : 'Furniture',
    color: colorOr(item.color, '#b8c0cc'),
    x: numberIn(item.x, -MAX_COORD, MAX_COORD, 0),
    y: numberIn(item.y, -MAX_COORD, MAX_COORD, 0),
    width: numberIn(item.width, 0.05, MAX_SIZE, 1),
    depth: numberIn(item.depth, 0.05, MAX_SIZE, 1),
    height: numberIn(item.height, 0.01, MAX_SIZE, 1), // (a rug is a couple of centimetres thick)
    rotation: numberIn(item.rotation, -3600, 3600, 0),
  }
}

function cleanStair(room, stair) {
  const number = (value, fallback) => (isNumber(value) ? value : fallback)
  return clampStair(room, { ...stair, id: idOr(stair.id), x: number(stair.x, 0), y: number(stair.y, 0), width: number(stair.width, 1), length: number(stair.length, 4.5) })
}

function cleanRoom(room) {
  const width = numberIn(room.width, MIN_SIZE, MAX_SIZE, 4)
  const height = numberIn(room.height, MIN_SIZE, MAX_SIZE, 4)
  const wallKeys = room.shape === 'L' ? L_WALL_KEYS : RECT_WALL_KEYS // an L room has six walls
  const walls = isObject(room.walls) ? room.walls : {}
  const cleaned = {
    ...room,
    id: idOr(room.id),
    name: typeof room.name === 'string' ? room.name.slice(0, MAX_NAME_LENGTH) : 'Room',
    x: numberIn(room.x, -MAX_COORD, MAX_COORD, 0),
    y: numberIn(room.y, -MAX_COORD, MAX_COORD, 0),
    width,
    height,
    ...(room.rotation !== undefined ? { rotation: numberIn(room.rotation, -3600, 3600, 0) } : {}),
    wallColor: colorOr(room.wallColor, '#ffffff'),
    floorColor: colorOr(room.floorColor, '#d4c5a9'),
    ...(room.floorMaterial !== undefined ? { floorMaterial: FLOOR_MATERIAL_KEYS.includes(room.floorMaterial) ? room.floorMaterial : 'plain' } : {}),
    walls: Object.fromEntries(wallKeys.map((key) => [key, typeof walls[key] === 'boolean' ? walls[key] : true])),
    wallColors: colourMap(room.wallColors) ?? {},
    doors: objects(room.doors).map((d) => ({ ...cleanDoor(d), wall: wallOr(d.wall, wallKeys) })),
    windows: objects(room.windows).map((w) => ({ ...cleanWindow(w), wall: wallOr(w.wall, wallKeys) })),
    pictures: cleanPictures(room.pictures, { wallKeys }),
    interiorWalls: objects(room.interiorWalls).map(cleanInteriorWall),
    furniture: objects(room.furniture).map(cleanFurniture),
  }
  if (room.stairs !== undefined) cleaned.stairs = objects(room.stairs).map((stair) => cleanStair(cleaned, stair))
  // a level is a whole number from 0 up; anything else is dropped (the room is then on the ground floor)
  if (!(Number.isInteger(room.level) && room.level >= 0 && room.level < MAX_LEVELS)) delete cleaned.level
  // the names and codes written for the room's colours: only about real colours, and only text of a sensible length
  if (room.colourNames !== undefined) keep(cleaned, 'colourNames', cleanColourNames(room.colourNames))
  // wall heights: only for the walls this room has, and only the ones set lower than the usual; the rest is the full height
  if (room.wallHeights !== undefined) {
    const lowered = isObject(room.wallHeights) ? wallKeys.filter((key) => cleanWallHeight(room.wallHeights[key]) !== null) : []
    keep(cleaned, 'wallHeights', lowered.length > 0 && Object.fromEntries(lowered.map((key) => [key, cleanWallHeight(room.wallHeights[key])])))
  }
  // columns: only real ones, inside the room, no more than a sensible number; the field is not there when the room has none
  keep(cleaned, 'columns', cleanColumns(room.columns, cleaned))
  // beams: only real ones (both ends numbers, inside the room, long enough, a sane width and depth), none twice, no more than a sensible number
  keep(cleaned, 'beams', cleanBeams(room.beams, cleaned))
  // walls marked load-bearing: only this room's own walls (by key), and only `true`
  keep(cleaned, 'loadBearing', cleanLoadBearing(room.loadBearing, wallKeys))
  // wall thicknesses (outside, and shared with a neighbour) are numbers a wall can be built to; anything else is dropped, and the usual one used
  ;['wallThickness', 'innerWallThickness'].forEach((key) => {
    if (room[key] === undefined) return
    if (isNumber(room[key])) cleaned[key] = numberIn(room[key], 0.02, 1, 0.23)
    else delete cleaned[key]
  })
  // locked is only ever true; anything else means the room is not locked
  if (room.locked !== true) delete cleaned.locked
  // wall finishes (inside, and outside) are kept only when they are one we have; anything else is plain paint, which is not written down
  ;['wallFinish', 'outerFinish'].forEach((key) => {
    if (cleanWallFinish(room[key]) === undefined) delete cleaned[key]
  })
  // the same for paint finishes (glossy, sand...): one we have, or nothing, which is matt paint
  ;['wallPaint', 'outerPaint'].forEach((key) => {
    if (cleanPaintFinish(room[key]) === undefined) delete cleaned[key]
  })
  // wallpapers: only on faces of walls this room has, only real photos embedded in the plan; the field is not there when there is none
  keep(cleaned, 'wallPapers', cleanBoundaryPapers(room.wallPapers, wallKeys))
  // an outside colour is optional, so a bad one is dropped rather than replaced
  if (!(typeof room.exteriorColor === 'string' && HEX_COLOR.test(room.exteriorColor))) delete cleaned.exteriorColor
  // (the colours of the outside faces, the same: kept to colours, and not written when there is none)
  const outsideColors = colourMap(room.outsideColors)
  if (outsideColors) cleaned.outsideColors = outsideColors
  else delete cleaned.outsideColors
  return cleaned
}

// returns the rooms safe to load, or null when `rooms` isn't a list of rooms at all
export function sanitizeRooms(rooms) {
  if (!Array.isArray(rooms)) return null
  // (a plan holds no more wallpapers than MAX_WALL_PAPERS, whatever file or link it came from: the rooms listed last lose theirs first)
  return limitPapers(objects(rooms).slice(0, MAX_ROOMS).map(cleanRoom))
}
