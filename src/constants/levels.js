// A house can have several floors ("levels"). Each room says which one it is on with `level` (0 = the
// ground floor; a room with no `level` is on the ground floor, so every design made before levels existed
// is still just one floor). Floors are stacked in 3D: each is one wall height plus the slab between them.
export const WALL_HEIGHT = 3 // meters, floor to ceiling
export const SLAB_THICKNESS = 0.2 // the floor between two levels
export const STOREY_HEIGHT = WALL_HEIGHT + SLAB_THICKNESS // from one floor's surface to the next one's
export const MAX_LEVELS = 6

export const levelOf = (room) => room.level ?? 0
export const levelElevation = (level) => level * STOREY_HEIGHT
export const levelName = (level) => (level === 0 ? 'Ground floor' : `Level ${level}`)
export const roomsOnLevel = (rooms, level) => rooms.filter((room) => levelOf(room) === level)
export const sameLevel = (a, b) => levelOf(a) === levelOf(b)

// how many levels the rooms span (at least one, even for an empty house)
export const levelCount = (rooms) => rooms.reduce((most, room) => Math.max(most, levelOf(room) + 1), 1)
