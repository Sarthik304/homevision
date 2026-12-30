// What each room is made of, counted for the cost estimate: its floor finish, the paint on its walls, the brickwork that is its share, its
// doors and windows by kind, its stairs and its furniture by kind. It is the same counting as the shopping list (quantities.js), cut up
// room by room, so every figure adds up to the whole home's:
//   - the floors add up to the carpet area on the Area card;
//   - the paint and the brick walls add up to the shopping list's totals. A wall between two rooms is split HALF AND HALF between them
//     (an outside wall is wholly the room inside it; a wall a room draws inside itself is its own), and the paint on a wall's inside is
//     the room's whose face it is. Outside paint goes with the room that built that outside wall;
//   - the doors, windows, stairs and furniture are the very ones the shopping list counts.
// Amounts are in square metres (areas) or whole pieces, whatever unit the plan is shown in. There are NO prices here: see costEstimate.js.
// Framework-free, for testing.
import { levelCount, levelName, levelOf } from '../constants/levels'
import { DOOR_PRESETS, WINDOW_PRESETS, presetNamed } from '../constants/openings'
import { FLOOR_MATERIALS, floorItemName } from '../constants/floors'
import { FURNITURE_CATEGORIES, FURNITURE_PRESETS, furnitureKind } from '../constants/furniture'
import { houseAreas } from './areas'
import { ownedDoors, ownedWindows } from './doorLeaf'
import { wallsByRoom } from './quantities'

export const GROUPS = [
  { key: 'floors', title: 'Floors' },
  { key: 'walls', title: 'Walls and paint' },
  { key: 'doors', title: 'Doors' },
  { key: 'windows', title: 'Windows' },
  { key: 'stairs', title: 'Stairs' },
  { key: 'furniture', title: 'Furniture and fittings' },
]
const GROUP_INDEX = Object.fromEntries(GROUPS.map((g, i) => [g.key, i]))
export const groupTitle = (key) => GROUPS.find((g) => g.key === key)?.title ?? key

// the one rate that stands in for every kind of furniture that has no rate of its own
export const OTHER_FURNITURE = 'furnOther'

const OTHER = 'Other furniture'
const FURNITURE_ORDER = new Map(FURNITURE_PRESETS.map((kind, i) => [kind.type, FURNITURE_CATEGORIES.indexOf(kind.category) * 1000 + i]))

const floorMaterial = (room) => FLOOR_MATERIALS.find((m) => m.key === (room.floorMaterial ?? 'plain')) ?? FLOOR_MATERIALS[0]

// a door or window's kind: its preset, or "other" for one of a size of its own
function openingCategory(kind, item) {
  const presets = kind === 'door' ? DOOR_PRESETS : WINDOW_PRESETS
  const preset = presetNamed(presets, item.preset)
  if (preset) return { key: `${kind}:${preset.key}`, group: `${kind}s`, label: preset.label, measure: 'count', rank: presets.indexOf(preset) }
  return { key: `${kind}:other`, group: `${kind}s`, label: kind === 'door' ? 'Other door (a size of its own)' : 'Other window (a size of its own)', measure: 'count', rank: presets.length }
}

// what a category (a kind of thing that can have a rate) is called, and which group it is in -> { key, group, label, measure, rank }
export function categoryOf(key) {
  if (key.startsWith('floor:')) {
    const index = FLOOR_MATERIALS.findIndex((m) => m.key === key.slice(6))
    const material = FLOOR_MATERIALS[Math.max(0, index)]
    return { key, group: 'floors', label: floorItemName(material), measure: 'area', rank: Math.max(0, index) }
  }
  if (key === 'paintIn') return { key, group: 'walls', label: 'Inside paint', measure: 'area', rank: 0 }
  if (key === 'paintOut') return { key, group: 'walls', label: 'Outside paint', measure: 'area', rank: 1 }
  if (key === 'brick') return { key, group: 'walls', label: 'Brick or block walls (one face)', measure: 'area', rank: 2 }
  if (key.startsWith('door:') || key.startsWith('window:')) {
    const kind = key.startsWith('door:') ? 'door' : 'window'
    const presets = kind === 'door' ? DOOR_PRESETS : WINDOW_PRESETS
    const preset = presetNamed(presets, key.slice(kind.length + 1))
    return openingCategory(kind, preset ? { preset: preset.key } : {})
  }
  if (key === 'stairs') return { key, group: 'stairs', label: 'Staircase', measure: 'count', rank: 0 }
  if (key === OTHER_FURNITURE) return { key, group: 'furniture', label: OTHER, measure: 'count', rank: 1e6 }
  const kind = furnitureKind(key.slice(5))
  return { key, group: 'furniture', label: kind?.label ?? OTHER, measure: 'count', rank: FURNITURE_ORDER.get(key.slice(5)) ?? 1e6 }
}

// the key a piece of furniture is priced under: its kind, or "other" for one the catalogue does not know (a design from a newer version)
const furnitureKey = (piece) => (furnitureKind(piece.type) ? `furn:${piece.type}` : OTHER_FURNITURE)

// -> { empty, rooms: [{ id, name, level, floorName, lines: [{ key, group, label, measure, rank, raw }] }], categories: [{ ...category, raw, rooms }], totals }
// A line is one kind of thing in one room; `raw` is square metres or a number of pieces. `categories` are the same, added up over the rooms.
// `totals` are what the lists add up to, to check them against quantities.js.
export function roomQuantities(rooms) {
  if (rooms.length === 0) return { empty: true, rooms: [], categories: [], totals: null }
  const areas = houseAreas(rooms)
  const carpetOf = new Map(areas.floors.flatMap((floor) => floor.rooms.map((r) => [r.id, r.carpet])))
  const walls = wallsByRoom(rooms)
  const several = levelCount(rooms) > 1

  const counted = rooms.map((room) => {
    const amounts = new Map()
    const put = (key, raw) => {
      if (raw > 1e-9) amounts.set(key, (amounts.get(key) ?? 0) + raw)
    }
    put(`floor:${floorMaterial(room).key}`, carpetOf.get(room.id) ?? 0)
    const own = walls.get(room.id)
    put('paintIn', own?.paintInside ?? 0)
    put('paintOut', own?.paintOutside ?? 0)
    put('brick', own?.wallArea ?? 0)
    const partitions = (kind) => (room.interiorWalls ?? []).flatMap((wall) => (kind === 'door' ? (wall.doors ?? []) : (wall.windows ?? [])))
    ;[...ownedDoors(room, rooms), ...partitions('door')].forEach((door) => put(openingCategory('door', door).key, 1))
    ;[...ownedWindows(room, rooms), ...partitions('window')].forEach((win) => put(openingCategory('window', win).key, 1))
    put('stairs', (room.stairs ?? []).length)
    ;(room.furniture ?? []).forEach((piece) => put(furnitureKey(piece), 1))
    const lines = [...amounts]
      .map(([key, raw]) => ({ ...categoryOf(key), raw }))
      .sort((a, b) => GROUP_INDEX[a.group] - GROUP_INDEX[b.group] || a.rank - b.rank || a.label.localeCompare(b.label))
    return { id: room.id, name: room.name, level: levelOf(room), floorName: several ? levelName(levelOf(room)) : '', lines }
  })

  const all = new Map()
  counted.forEach((room) =>
    room.lines.forEach((line) => {
      const entry = all.get(line.key) ?? { ...categoryOf(line.key), raw: 0, rooms: 0 }
      entry.raw += line.raw
      entry.rooms += 1
      all.set(line.key, entry)
    })
  )
  const categories = [...all.values()].sort((a, b) => GROUP_INDEX[a.group] - GROUP_INDEX[b.group] || a.rank - b.rank || a.label.localeCompare(b.label))
  const sumOf = (test) => categories.filter(test).reduce((sum, c) => sum + c.raw, 0)
  const totals = {
    floorArea: sumOf((c) => c.group === 'floors'),
    paintInside: sumOf((c) => c.key === 'paintIn'),
    paintOutside: sumOf((c) => c.key === 'paintOut'),
    wallArea: sumOf((c) => c.key === 'brick'),
    doors: sumOf((c) => c.group === 'doors'),
    windows: sumOf((c) => c.group === 'windows'),
    stairs: sumOf((c) => c.group === 'stairs'),
    furniture: sumOf((c) => c.group === 'furniture'),
  }
  return { empty: false, rooms: counted, categories, totals }
}
