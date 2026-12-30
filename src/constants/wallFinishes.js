// The finishes a room's walls can have in the 3D view, besides plain paint. Each is a pattern drawn on a small canvas (see utils/wallTextures.js)
// that the wall's colour tints, the way a floor pattern is tinted by the floor colour: so the wall colour pickers keep working, and "Brick" in
// white is whitewashed brick. They are drawn patterns, NOT photographs of a product, and no maker's name or code is used or implied.
//
// A room keeps two short keys from this list: `wallFinish` (the faces that look into the room, and every face of a wall drawn inside it) and
// `outerFinish` (the faces that look out). Plain paint is the usual wall and is not written down: a room with neither field is drawn exactly as
// it always was. The plan (2D) never shows a finish; it keeps showing the wall colour.
//
//   key        what is saved
//   name       what people read
//   pattern    which drawing (utils/wallTextures.js)
//   tile       the real size, in metres [along the wall, up the wall], of the picture before it repeats: a brick course is 7.5 cm, so
//              the brick picture is 6 courses (45 cm) tall; a small tile is 20 cm, so its picture is 2 tiles (40 cm) across. The 3D wall's
//              pictures are laid out in metres from this, so the bricks are the same size on a 2 m wall as on a 12 m one. The four worn
//              finishes (siding, weathered, roughcast, concrete) have bigger pictures, 2 m or more, so no repeat shows; the weathered one is
//              4.8 m square though a wall is 3 m at most, so its damp and dirt at the foot of the wall carry on smoothly where it repeats.
//   roughness  how shiny: tiles pick up a little light, brick and plaster none
//   suggest    (some) a colour that gives it its usual look, offered as a one-tap extra: the pattern itself is only tinted by the wall colour
export const WALL_FINISHES = [
  { key: 'brick', name: 'Brick', pattern: 'brick', tile: [0.45, 0.45], roughness: 1, suggest: { name: 'Brick red', hex: '#c0664b' } },
  { key: 'stone', name: 'Stone cladding', pattern: 'stone', tile: [0.6, 0.6], roughness: 1, suggest: { name: 'Sandstone', hex: '#cdb891' } },
  { key: 'wood', name: 'Wood panelling', pattern: 'panel', tile: [0.6, 0.6], roughness: 0.8, suggest: { name: 'Chestnut', hex: '#a87a56' } },
  { key: 'tiles', name: 'Tiles (small)', pattern: 'tiles', tile: [0.4, 0.4], roughness: 0.4 },
  { key: 'plaster', name: 'Plaster texture', pattern: 'plaster', tile: [0.5, 0.5], roughness: 1 },
  { key: 'siding', name: 'Lap siding', pattern: 'siding', tile: [2.4, 2.4], roughness: 0.85, suggest: { name: 'Soft blue-grey', hex: '#9fb2bf' } },
  { key: 'weathered', name: 'Weathered plaster', pattern: 'weathered', tile: [4.8, 4.8], roughness: 1, suggest: { name: 'Old whitewash', hex: '#e9e3d3' } },
  { key: 'roughcast', name: 'Roughcast (stucco)', pattern: 'roughcast', tile: [2, 2], roughness: 1, suggest: { name: 'Warm cream', hex: '#e7dcc3' } },
  { key: 'concrete', name: 'Bare concrete', pattern: 'concrete', tile: [2.4, 2.4], roughness: 0.9, suggest: { name: 'Concrete grey', hex: '#b9b9b5' } },
]

export const WALL_FINISH_KEYS = WALL_FINISHES.map((f) => f.key)

// the finish for a saved key, or null (for plain paint, nothing, or a key this version does not know)
export const wallFinishOf = (key) => WALL_FINISHES.find((f) => f.key === key) ?? null

// a saved value as it should be kept: its key when it is one of ours, otherwise undefined (the field is then left out, which is plain paint)
export const cleanWallFinish = (value) => (typeof value === 'string' && WALL_FINISH_KEYS.includes(value) ? value : undefined)

// the finish a room has on one side of its walls, or null: `side` is 'inside' or 'outside'
export const roomFinish = (room, side) => wallFinishOf(side === 'outside' ? room?.outerFinish : room?.wallFinish)
