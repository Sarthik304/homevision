import { PLANT_TYPES, WALL_PIECE_PARTS, barkSpec, canopyScale, leafLook, partWallSpec, tintHex } from './naturalLook'

// What the Natural look does to one part of a catalogue piece (see components/3d/FurnitureParts.jsx and utils/naturalLook.js), apart from
// plain numbers and colours, so it can be checked without a browser. `look` is the piece's variation (furnitureLook) or null when the look is off:
// then nothing here changes anything.
const BODY_KEYS = ['body', 'dim', 'pale']
const isLeaf = (part) => (part.s === 'sph' || part.s === 'cone') && BODY_KEYS.includes(part.c)

// the paint of a part, `base` being what it has always been ({ color, ... }): the same object when the look is off. The piece's own colour is
// already varied (see FurnitureItem), so a part in it only gets the piece's roughness; a part in a stock colour (legs, handles) is a hair lighter
// or darker with the piece; each blob of a tree's leaves is its own green.
export function naturalPaint(base, part, index, { look, seed, type }) {
  if (!look || part.c === 'glow') return base
  let color = base.color
  if (!BODY_KEYS.includes(part.c)) color = tintHex(color, look.lum)
  if (PLANT_TYPES.includes(type) && isLeaf(part)) {
    const leaf = leafLook(seed, index)
    color = tintHex(color, leaf.lum, leaf.hue)
  }
  return { ...base, color, roughness: look.roughness }
}

// what else is done to a part: { scale } (a factor on each axis, for a part of a canopy: never beyond the footprint) and { spec } (a surface
// look of its own: bark on a trunk, stains on a wall or a pillar); both null for most parts and whenever the look is off
export function naturalExtras(part, index, { look, seed, type, width, height, depth }) {
  if (!look) return { spec: null, scale: null }
  if (PLANT_TYPES.includes(type) && isLeaf(part)) return { spec: null, scale: canopyScale(seed, index) }
  if (PLANT_TYPES.includes(type) && part.c === 'wood' && part.s === 'cyl') return { spec: barkSpec(`${seed}:${index}`, part.w * width, part.h * height), scale: null }
  if (WALL_PIECE_PARTS[type]?.includes(part.c) && part.s === 'box') {
    const grounded = (part.y - part.h / 2) * height < 0.05
    return { spec: partWallSpec(`${seed}:${index}`, [part.w * width, part.h * height, part.d * depth], grounded), scale: null }
  }
  return { spec: null, scale: null }
}
