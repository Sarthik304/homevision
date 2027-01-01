// The finishes the wall PAINT can have in the 3D view: how the paint looks (flat, a soft sheen, shiny, pearly, velvety, or with a grain), not a different
// material. The wall colour is still the wall colour: a finish only changes how it takes the light, so "Glossy" in white is white gloss paint. They are
// drawn, not photographs of a product, and no maker's name or code is used or implied.
//
// A room keeps two short keys from this list: `wallPaint` (the faces that look into the room, and every face of a wall drawn inside it) and `outerPaint`
// (the faces that look out), the same two sides as the wall finishes (constants/wallFinishes.js). Matt is the usual paint and is not written down: a room
// with neither field is drawn exactly as it always was. The plan (2D) never shows a finish; it keeps showing the wall colour.
//
// A wall finish (brick, tiles, wallpaper...) is a different material and takes the place of the paint's: putting one on a side takes the paint finish
// off it, and putting a paint finish on takes the wall finish off (see the store), so a side has one or the other.
//
//   key        what is saved
//   name       what people read
//   roughness  how shiny (1 is flat, lower is shinier)
//   physical   true where the material needs more than a standard one (a clear coat, a sheen, a pearly shine): only those are MeshPhysicalMaterials
//   clearcoat, clearcoatRoughness, metalness, sheen, sheenRoughness, pearl   the rest of how it takes the light (see utils/paintMaterial.js)
//   bump       the name of the shared picture of tiny bumps the light catches (utils/paintTextures.js), and with it
//   tile       the real size, in metres, of that picture before it repeats, and `bumpScale` how deep the bumps look
export const PAINT_FINISHES = [
  { key: 'satin', name: 'Satin', roughness: 0.55 },
  { key: 'gloss', name: 'Glossy', physical: true, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.02 },
  { key: 'metallic', name: 'Metallic', physical: true, roughness: 0.28, metalness: 0.25, clearcoat: 0.5, clearcoatRoughness: 0.12, pearl: true },
  { key: 'velvet', name: 'Velvet', physical: true, roughness: 1, sheen: 1, sheenRoughness: 0.5 },
  { key: 'sand', name: 'Sand', roughness: 0.95, bump: 'sand', tile: [0.6, 0.6], bumpScale: 1.2 },
  { key: 'peel', name: 'Orange peel', roughness: 0.9, bump: 'peel', tile: [0.8, 0.8], bumpScale: 1.1 },
  { key: 'stipple', name: 'Stipple', roughness: 0.95, bump: 'stipple', tile: [0.8, 0.8], bumpScale: 0.7 },
]

export const PAINT_FINISH_KEYS = PAINT_FINISHES.map((f) => f.key)

// the finish for a saved key, or null (for matt paint, nothing, or a key this version does not know)
export const paintFinishOf = (key) => PAINT_FINISHES.find((f) => f.key === key) ?? null

// a saved value as it should be kept: its key when it is one of ours, otherwise undefined (the field is then left out, which is matt paint)
export const cleanPaintFinish = (value) => (typeof value === 'string' && PAINT_FINISH_KEYS.includes(value) ? value : undefined)

// the paint finish a room has on one side of its walls, or null: `side` is 'inside' or 'outside'
export const roomPaint = (room, side) => paintFinishOf(side === 'outside' ? room?.outerPaint : room?.wallPaint)
