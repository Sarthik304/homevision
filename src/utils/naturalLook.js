import { Color } from 'three'
import { seeded } from './floorTextures'

// The "Natural look" of the 3D view: real things are worn, off-square, dusty and slightly mismatched, so every effect here is a small, seeded
// variation on the colour a person chose (a viewing preference, never part of a design: see store/useNaturalLookStore.js).
//
// Everything in this file is plain numbers and strings, so it can be checked without a browser:
//   - the limits of every variation (LIMITS) and the functions that draw a variation from an element's id (always the same for the same id,
//     never Math.random, so a design looks the same on every visit, in the walkthrough and in a saved picture),
//   - the little noise pictures the 3D surfaces are varied with (`makePlasterData`, `makeLawnData`): soft, seamless, and centred on "no change",
//     so a surface is about as many pixels lighter as darker than the colour it was given,
//   - the specs (`wallSpec`, `floorSpec`, ...) that say how one surface is varied, which utils/naturalPatch.js turns into a shader.
// A multiplier map holds, per channel, n in [-0.5, 0.5] stored as a byte (0.5 = no change); a surface's colour is multiplied by 1 + n * amp.

// How far each variation may go (luminance is the share of light the surface gives back: 0.03 is 3 % lighter or darker than chosen)
export const LIMITS = {
  roomTint: 0.02, // the walls of one room are a shade lighter or darker than the next room's paint, by up to this
  doorTint: 0.03, // so are two doors
  furnitureLum: 0.03, // a piece of furniture, in luminance
  furnitureHue: 2, // degrees, in either direction (small: a row of chairs is the same colour, not a different one)
  furnitureRough: 0.1, // how much shinier than a flat finish a piece may be (it is never rougher: a flat finish is already 1)
  leafLum: 0.1, // each blob of a tree's leaves
  leafHue: 6, // degrees
  canopyScale: [0.94, 1], // each part of a tree's canopy is scaled, on each axis, between these (it stays inside the footprint the plan draws)
  kerbLum: 0.03, // each side of the kerb round the plot
  wall: 0.1, // plain wall mottling: the span of the picture (its quietest to its strongest spot), so about +-1.7 % typically, +-5 % at most
  floor: 0.1,
  roof: 0.14,
  stain: 0.12, // the dark band at the foot of a wall: how much darker its darkest point is
}

const clamp = (value, low, high) => Math.min(high, Math.max(low, value))
const signed = (u) => u * 2 - 1

// a seed (any text or number) as a 32-bit whole number: FNV-1a
export function hashSeed(...parts) {
  const text = parts.join('|')
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

// `count` numbers between 0 and 1 for a seed, always the same
export function draw(seed, count) {
  const random = seeded(hashSeed(seed))
  random()
  random() // (the first few of a hash-seeded run are the least mixed)
  return Array.from({ length: count }, random)
}

// ---- colours

// a colour (hex) made `lum` times as light (in light, not in the digits) and turned `hue` degrees round the colour wheel
export function tintHex(hex, lum = 1, hue = 0) {
  const color = new Color(hex)
  if (hue) {
    const hsl = {}
    color.getHSL(hsl)
    color.setHSL((hsl.h + hue / 360 + 1) % 1, hsl.s, hsl.l)
  }
  return `#${color.multiplyScalar(lum).getHexString()}`
}

// the colour as it is when the look is on, or as it was given when it is off
export const toned = (on, hex, lum, hue = 0) => (on ? tintHex(hex, lum, hue) : hex)

// the walls of a room: one shade lighter or darker than the paint chosen, the same all round that room (`part` tells inside from outside)
export const roomTint = (roomId, part = 'wall') => 1 + LIMITS.roomTint * signed(draw(`room|${roomId}|${part}`, 1)[0])
export const doorTint = (doorId) => 1 + LIMITS.doorTint * signed(draw(`door|${doorId}`, 1)[0])
export const kerbTint = (side) => 1 + LIMITS.kerbLum * signed(draw(`kerb|${side}`, 1)[0])

// one piece of furniture: how much lighter or darker, how far round the colour wheel, and how much shinier. The size and place of a piece
// are never varied: the plan's geometry stays exact.
export function furnitureLook(id) {
  const [a, b, c] = draw(`piece|${id}`, 3)
  return { lum: 1 + LIMITS.furnitureLum * signed(a), hue: LIMITS.furnitureHue * signed(b), roughness: 1 - LIMITS.furnitureRough * c }
}

// the blobs of a tree's leaves (`index` says which part): each its own green, a little lighter or darker and a little more yellow or blue
export function leafLook(id, index) {
  const [a, b] = draw(`leaf|${id}|${index}`, 2)
  return { lum: 1 + LIMITS.leafLum * signed(a), hue: LIMITS.leafHue * signed(b) }
}

// how much each axis of one canopy part is scaled, so no two trees (or two blobs of one) are the same shape; never beyond the footprint
export function canopyScale(id, index) {
  const [low, high] = LIMITS.canopyScale
  return draw(`canopy|${id}|${index}`, 3).map((u) => low + (high - low) * u)
}

// ---- where a picture lands on a surface

// how a surface's picture is laid on it: turned, shifted and a little larger or smaller, from a seed, so neighbouring surfaces never line up.
// `turn` is false for what has a grain of its own to keep (bricks, boards): those are only shifted along.
export function faceLook(seed, { turn = true } = {}) {
  const [a, b, c, d] = draw(`face|${seed}`, 4)
  return { angle: turn ? a * Math.PI * 2 : 0, x: b, y: turn ? c : 0, scale: 0.92 + d * 0.16 }
}

// ---- noise pictures

// seamless soft noise, `size` x `size`, summing smoothly interpolated random values on grids of `cells` cells (each grid wraps round, so the picture
// repeats with no seam). `octaves` is [[cells, weight], ...]. Returns a Float32Array.
export function tileableNoise(size, octaves, random) {
  const out = new Float32Array(size * size)
  octaves.forEach(([cells, weight]) => {
    const lattice = Float32Array.from({ length: cells * cells }, () => random() * 2 - 1)
    const at = (i, j) => lattice[(j % cells) * cells + (i % cells)]
    const step = cells / size
    for (let y = 0; y < size; y++) {
      const gy = y * step
      const j = Math.floor(gy)
      const ty = gy - j
      const sy = ty * ty * (3 - 2 * ty)
      for (let x = 0; x < size; x++) {
        const gx = x * step
        const i = Math.floor(gx)
        const tx = gx - i
        const sx = tx * tx * (3 - 2 * tx)
        const top = at(i, j) + (at(i + 1, j) - at(i, j)) * sx
        const bottom = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * sx
        out[y * size + x] += weight * (top + (bottom - top) * sy)
      }
    }
  })
  return out
}

const meanOf = (values) => values.reduce((sum, v) => sum + v, 0) / values.length
const stdOf = (values, mean) => Math.sqrt(values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length)

// a field with no average and a spread of exactly `spread`
function standardised(values, spread) {
  const mean = meanOf(values)
  const std = stdOf(values, mean) || 1
  return values.map((v) => ((v - mean) / std) * spread)
}

// the fields (one per channel, each n in [-0.5, 0.5]) as the bytes of an RGBA picture, with each channel's average put back to exactly none
function toBytes(channels, size) {
  const fixed = channels.map((values) => {
    let out = Float32Array.from(values, (v) => clamp(v, -0.5, 0.5))
    for (let pass = 0; pass < 3; pass++) {
      const mean = meanOf(out)
      out = out.map((v) => clamp(v - mean, -0.5, 0.5))
    }
    return out
  })
  const data = new Uint8Array(size * size * 4)
  for (let i = 0; i < size * size; i++) {
    for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.round(127.5 + fixed[c][i] * 255)
    data[i * 4 + 3] = 255
  }
  return data
}

export const PLASTER_SIZE = 256
export const PLASTER_TILE = 4 // metres one picture covers on a wall, a floor or a roof: well beyond the 2 m the eye needs to stop seeing it repeat
const PLASTER_SPREAD = 0.17 // the picture's standard deviation (in n units; the surface's amp scales it)

// The grey mottling of plastered or screeded surfaces: broad patches (a metre or so), finer cloudiness, then the faint stipple of a roller or a
// trowel. Seamless; the same one for every wall, floor and roof (each lays it differently, see faceLook).
export function makePlasterData(size = PLASTER_SIZE) {
  const random = seeded(0x51a57e7)
  const field = tileableNoise(size, [[3, 1], [6, 0.8], [14, 0.55], [40, 0.4], [128, 0.3]], random)
  const grey = standardised(field, PLASTER_SPREAD)
  return { size, data: toBytes([grey, grey, grey], size) }
}

export const LAWN_SIZE = 512
export const LAWN_TILE = 8 // metres: bigger than any lawn bed you would notice repeating, and laid at a random offset per plot

// a soft round blob at (cx, cy) of radius r, wrapping round the picture's edges: 1 at the middle, 0 beyond r
function blob(size, cx, cy, r) {
  const cells = []
  const reach = Math.ceil(r * 1.6)
  for (let dy = -reach; dy <= reach; dy++) {
    for (let dx = -reach; dx <= reach; dx++) {
      const w = Math.exp(-((dx * dx + dy * dy) / (r * r)) * 1.6)
      if (w < 0.02) continue
      cells.push([(((cy + dy) % size) + size) % size * size + ((((cx + dx) % size) + size) % size), w])
    }
  }
  return cells
}

// The lawn: several greens from blue-green to straw in broad patches, finer blotching, short dark tufts, patches of clover, and a few thin,
// worn, dry spots. Colours are changes to the ground colour (not colours of their own) and each channel averages to no change, so the lawn
// is the green that was chosen on average. Seamless.
export function makeLawnData(size = LAWN_SIZE) {
  const random = seeded(0x1a3b9e)
  const hue = standardised(tileableNoise(size, [[3, 1], [7, 0.55]], random), 1).map((v) => Math.tanh(v * 0.9)) // blue-green (-1) to straw (+1)
  const blotch = standardised(tileableNoise(size, [[9, 1], [22, 0.6]], random), 1)
  const fine = standardised(tileableNoise(size, [[96, 1], [256, 0.7]], random), 1)
  const red = new Float32Array(size * size)
  const green = new Float32Array(size * size)
  const blue = new Float32Array(size * size)
  for (let i = 0; i < size * size; i++) {
    red[i] = hue[i] * 0.1 + blotch[i] * 0.03 + fine[i] * 0.03
    green[i] = hue[i] * -0.012 + blotch[i] * 0.035 + fine[i] * 0.035
    blue[i] = hue[i] * -0.13 + blotch[i] * 0.03 + fine[i] * 0.03
  }
  const lay = (count, radius, [dr, dg, db]) => {
    for (let n = 0; n < count; n++) {
      const r = radius[0] + random() * (radius[1] - radius[0])
      const weight = 0.6 + random() * 0.4
      blob(size, Math.floor(random() * size), Math.floor(random() * size), r).forEach(([at, w]) => {
        red[at] += dr * w * weight
        green[at] += dg * w * weight
        blue[at] += db * w * weight
      })
    }
  }
  lay(8, [22, 46], [-0.025, 0.07, -0.03]) // clover: a fresher, lighter green
  lay(5, [10, 26], [0.13, 0.02, -0.1]) // thin, worn, dry spots
  lay(110, [3, 6.5], [-0.07, -0.1, -0.07]) // darker tufts
  return { size, data: toBytes([red, green, blue], size) }
}

// the average and the spread of each colour channel of an RGBA picture, as n in [-0.5, 0.5] (for checking a picture)
export function textureStats({ data }) {
  return [0, 1, 2].map((channel) => {
    const values = []
    let min = Infinity
    let max = -Infinity
    for (let i = channel; i < data.length; i += 4) {
      const n = data[i] / 255 - 0.5
      values.push(n)
      if (n < min) min = n
      if (n > max) max = n
    }
    const mean = meanOf(values)
    return { mean, std: stdOf(values, mean), min, max }
  })
}

// ---- what to do to each kind of surface (read by utils/naturalPatch.js)
//
// A spec is plain data:
//   plane   how a surface is laid out for the picture: 0 a wall (by the way each face points), 1 a floor or the ground (x and y of the mesh),
//           2 a roof (x and z), 3 a tree trunk (streaks running up it)
//   texture 'plaster' or 'lawn'          size   metres one repeat of the picture covers      angle, x, y   where it is laid
//   amp     [r, g, b] how strongly it changes each channel
//   band    [strength, height, period, offset]: a darker band at the foot (dirt, scuffs, rain splash); `period` > 0 repeats it up the surface
//   band2, side   for a wall: `band2` is the band on its outdoor face, `side` which way (+1 / -1 along its z) the indoor face looks, 0 when both do
//   windows flat [x0, x1, sill, strength] x N: drip streaks under windows (outdoor faces)
//   detail  1: the picture is also laid again, finer, at another angle (the lawn)
//   shift   1: the surface already has a finish (bricks, tiles...): only shift that picture along, keep the rest of the surface plain
//   scale, off   for a part drawn from a unit shape: its size in metres and where its foot is (in the unit shape)
const WINDOW_SLOTS = 6
export const MAX_STREAK_WINDOWS = WINDOW_SLOTS

const grey = (a) => [a, a, a]

// a wall's surface (one material may cover both of its faces, so it says which is which by the way each face points). `finish` (bricks, tiles...)
// keeps its own picture: it is only shifted along and given the foot's dirt, with no mottling. `side` is the wall's own z that faces into a room
// (+1 or -1), or 0 for a wall inside a room, whose two faces both look into the room; the other face of a room's own wall is outdoors, with the
// splash of rain at its foot (only on the ground floor: `ground`) and drip streaks under its windows. `windows` are { start, end, sill } along the
// wall, in metres from its start, for the streaks.
export function wallSpec({ seed, finish = false, side = 0, ground = true, windows = [], length = 0 }) {
  const look = faceLook(seed, { turn: !finish })
  const streaks = []
  if (side !== 0 && !finish) {
    windows.slice(0, WINDOW_SLOTS).forEach(({ start, end, sill }) => {
      if (sill > 0.3) streaks.push(start - length / 2, end - length / 2, sill, 0.16)
    })
  }
  return {
    plane: 0,
    texture: 'plaster',
    size: PLASTER_TILE * look.scale,
    angle: look.angle,
    x: look.x,
    y: look.y,
    amp: finish ? grey(0) : grey(LIMITS.wall),
    band: [0.07, 0.18, 0, 0], // the scuffs and dust at the foot of an indoor face
    band2: ground ? [0.14, 0.55, 0, 0] : [0, 0, 0, 0], // the rain splash at the foot of an outdoor face
    side,
    windows: streaks,
    detail: 0,
    shift: finish ? 1 : 0,
  }
}

// a plain floor
export function floorSpec(seed) {
  const look = faceLook(`floor|${seed}`)
  return { plane: 1, texture: 'plaster', size: PLASTER_TILE * look.scale, angle: look.angle, x: look.x, y: look.y, amp: grey(LIMITS.floor), band: [0, 0, 0, 0], windows: [], detail: 0, shift: 0 }
}

// a roof's surface (screed or terrace tiles): gravelly mottling
export function roofSpec(seed) {
  const look = faceLook(`roof|${seed}`)
  return { plane: 2, texture: 'plaster', size: 3 * look.scale, angle: look.angle, x: look.x, y: look.y, amp: grey(LIMITS.roof), band: [0, 0, 0, 0], windows: [], detail: 1, shift: 0 }
}

// the wall round a roof's edge: painted like the outside walls, with a damp stain at its foot where the rain runs down onto the roof
export function parapetSpec(seed, { period, offset }) {
  const look = faceLook(`parapet|${seed}`)
  return { plane: 0, texture: 'plaster', size: PLASTER_TILE * look.scale, angle: look.angle, x: look.x, y: look.y, amp: grey(LIMITS.wall), band: [0.12, 0.3, period, offset], windows: [], detail: 0, shift: 0 }
}

// the ground of the plot: the lawn picture, laid in the plan's own coordinates so it does not move when the plot is resized, with a random offset
// from the plot's seed
export function groundSpec(seed, centre = [0, 0]) {
  const look = faceLook(`lawn|${seed}`, { turn: false })
  return { plane: 1, texture: 'lawn', size: LAWN_TILE, angle: 0, x: (look.x + centre[0] / LAWN_TILE) % 1, y: (look.y + centre[1] / LAWN_TILE) % 1, amp: [1, 1, 1], band: [0, 0, 0, 0], windows: [], detail: 1, shift: 0 }
}

// a box-shaped thing outside (the kerb): mottled like a wall, no band
export function kerbSpec(seed) {
  const look = faceLook(`kerb|${seed}`)
  return { plane: 0, texture: 'plaster', size: 2 * look.scale, angle: look.angle, x: look.x, y: look.y, amp: grey(LIMITS.wall), band: [0, 0, 0, 0], windows: [], detail: 0, shift: 0 }
}

// the pieces outside that wear like a wall (a compound wall, a gate's pillars): `size` is the part's size in metres [x, y, z], its foot at the
// bottom of the unit box (-0.5); `grounded` is whether that foot stands on the ground (a wall's cap does not, so it has no splash-back)
export function partWallSpec(seed, size, grounded = true) {
  const look = faceLook(`part|${seed}`)
  return { plane: 0, texture: 'plaster', size: PLASTER_TILE * look.scale, angle: look.angle, x: look.x, y: look.y, amp: grey(LIMITS.wall), band: grounded ? [0.1, 0.5, 0, 0] : [0, 0, 0, 0], windows: [], detail: 0, shift: 0, scale: size, off: [0, 0.5, 0] }
}

// a trunk: vertical streaks of bark, from the same picture squeezed so its patches run up the trunk. `diameter` and `height` in metres.
export function barkSpec(seed, diameter, height) {
  const look = faceLook(`bark|${seed}`, { turn: false })
  return { plane: 3, texture: 'plaster', size: 0.7, angle: 0, x: look.x, y: look.y, amp: grey(0.8), band: [0, 0, 0, 0], windows: [], detail: 1, shift: 0, scale: [diameter * 3, height * 0.05, 1], off: [0, 0.5, 0] }
}

// which catalogue pieces the outdoor effects apply to
export const PLANT_TYPES = ['tree', 'pine-tree', 'shrub']
export const WALL_PIECE_PARTS = { 'compound-wall': ['body', 'dim'], gate: ['brick'] }
