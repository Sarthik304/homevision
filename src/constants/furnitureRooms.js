// The rooms the furniture picker is sorted by (FurnitureCatalog.jsx): Furniture > Bedroom > the pieces that go in a bedroom.
// A piece can belong to several rooms (a rug or a curtain is for the living room and the bedroom), so each room lists the `type`s
// that go in it, the ones most people look for first at the top. Every piece of the catalogue is in at least one room (the test
// checks it); the custom item is the one exception, it has a row of its own in the picker.
//   key, name   what the row is called
//   types       the catalogue types in it, most common first
//   words       (optional) the words of a room's own name that mean this room, so a room called "Master bedroom" or "Kitchen dining"
//               gets it put first in the picker (matched on the start of a word; "bed" is "bedroom", "bed room" and "beds")

export const FURNITURE_ROOMS = [
  {
    key: 'living',
    name: 'Living room',
    words: ['living', 'lounge', 'hall', 'drawing', 'family', 'sitting', 'entrance', 'foyer'],
    types: [
      'sofa', 'coffee-table', 'tv-unit', 'armchair', 'rug', 'curtain', 'corner-sofa', 'side-table', 'indoor-plant', 'console-table',
      'sideboard', 'floor-lamp', 'pouf', 'round-coffee-table', 'display-cabinet', 'tall-bookcase', 'low-bookcase', 'cube-shelf', 'bench',
      'round-rug', 'shoe-cabinet', 'full-length-mirror', 'wall-shelf', 'open-shelving', 'table', 'chair', 'lego-sofa',
    ],
  },
  {
    key: 'bedroom',
    name: 'Bedroom',
    words: ['bed', 'master', 'guest', 'kid', 'nursery', 'suite'],
    types: [
      'double-bed', 'bed', 'wardrobe', 'bedside-table', 'king-bed', 'single-bed', 'sliding-wardrobe', 'dressing-table', 'chest-of-drawers',
      'rug', 'curtain', 'storage-bench', 'cot', 'bunk-bed', 'full-length-mirror', 'clothes-rail', 'toy-box', 'armchair', 'tv-unit',
      'side-table', 'floor-lamp', 'indoor-plant', 'round-rug', 'low-bookcase', 'wall-shelf', 'pouf', 'lego-bed',
    ],
  },
  {
    key: 'kitchen',
    name: 'Kitchen',
    words: ['kitchen', 'pantry', 'utility', 'scullery'],
    types: [
      'kitchen-counter', 'fridge', 'cooker', 'chimney', 'sink-unit', 'base-cabinet', 'wall-cabinet', 'tall-cabinet', 'kitchen-island',
      'dishwasher', 'washing-machine', 'utility-shelving', 'bar-stool', 'open-shelving', 'table', 'chair',
    ],
  },
  {
    key: 'bathroom',
    name: 'Bathroom',
    words: ['bath', 'toilet', 'wash', 'wc', 'restroom', 'powder', 'lavatory', 'shower'],
    types: [
      'toilet', 'wash-basin', 'shower-enclosure', 'bathtub', 'vanity-unit', 'geyser', 'mirror-cabinet', 'laundry-basket', 'washing-machine',
      'wall-shelf', 'full-length-mirror',
    ],
  },
  {
    key: 'dining',
    name: 'Dining room',
    words: ['dining'],
    types: [
      'large-dining-table', 'round-dining-table', 'dining-chair', 'table', 'chair', 'sideboard', 'display-cabinet', 'bench', 'bar-stool',
      'console-table', 'curtain', 'rug', 'round-rug', 'indoor-plant',
    ],
  },
  {
    key: 'study',
    name: 'Study & office',
    words: ['study', 'office', 'work', 'library'],
    types: [
      'desk', 'office-chair', 'corner-desk', 'tall-bookcase', 'low-bookcase', 'drawer-unit', 'filing-cabinet', 'cube-shelf', 'open-shelving',
      'table', 'chair', 'floor-lamp', 'armchair', 'wall-shelf', 'curtain', 'rug', 'indoor-plant',
    ],
  },
  {
    key: 'pooja',
    name: 'Pooja room',
    words: ['pooja', 'puja', 'mandir', 'prayer', 'temple'],
    types: ['pooja-unit', 'rug', 'wall-shelf', 'curtain', 'indoor-plant', 'round-rug', 'bench', 'side-table', 'floor-lamp'],
  },
  {
    key: 'outside',
    name: 'Outside',
    words: ['garden', 'porch', 'garage', 'parking', 'lawn', 'yard', 'courtyard', 'deck', 'terrace', 'balcony', 'verandah', 'patio', 'outside'],
    types: ['car', 'two-wheeler', 'tree', 'shrub', 'gate', 'compound-wall', 'pine-tree', 'bench'],
  },
  // not rooms: pieces that go in any of them
  { key: 'fittings', name: 'Lights, fans & AC', types: ['ceiling-fan', 'ceiling-light', 'split-ac', 'pendant-light', 'floor-lamp'] },
  { key: 'people', name: 'People for scale', types: ['person-adult', 'person-tall', 'person-child'] },
]

// the custom item (you give it a name and a size) is not in any room: the picker gives it a row of its own
export const CUSTOM_TYPE = 'custom'

// the catalogue entries of one room, in the room's order (a type this catalogue does not have is skipped)
export function roomPieces(room, presets) {
  const byType = new Map(presets.map((preset) => [preset.type, preset]))
  return room.types.map((type) => byType.get(type)).filter(Boolean)
}

// the words of a name, lower case: "Master-Bedroom 2" is master, bedroom, 2
const wordsOf = (name) =>
  String(name ?? '')
    .normalize('NFC')
    .toLowerCase()
    .split(/[^\p{L}\p{N}\p{M}]+/u)
    .filter(Boolean)

// the room of the picker that a plan room called `name` is (the first that any of its words starts with one of the room's words),
// or null when its name says nothing (Passage, Store, Duct…). For "Kitchen Dining" that is the kitchen.
export function roomForName(name) {
  const typed = wordsOf(name)
  if (typed.length === 0) return null
  return FURNITURE_ROOMS.find((room) => room.words?.some((word) => typed.some((w) => w.startsWith(word)))) ?? null
}

// the rows the picker lists: [{ room, items, here }] in the order of FURNITURE_ROOMS, except that the room that `roomName` is comes
// first (`here`), and a row with no pieces is left out
export function pickerRooms(presets, roomName = null) {
  const here = roomForName(roomName)
  const rows = FURNITURE_ROOMS.map((room) => ({ room, items: roomPieces(room, presets), here: room === here })).filter((row) => row.items.length > 0)
  return [...rows.filter((row) => row.here), ...rows.filter((row) => !row.here)]
}
