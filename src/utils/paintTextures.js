import { DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RGBAFormat, RepeatWrapping, UnsignedByteType } from 'three'
import { seeded } from './surfaceNoise'
import { tileableNoise } from './naturalLook'

// The bumps of the textured paint finishes (constants/paintFinishes.js: sand, orange peel, stipple), as small pictures of which way each spot of the
// wall leans (a "normal map"): the light then catches them the way it catches real paint, and the wall colour is not touched. Each is made here from
// plain numbers (no picture files, no photographs), seamless so it repeats with no seam, and SIZE pixels square. Framework-free up to the texture at
// the bottom, so the bumps can be checked without a browser.
//
// A picture covers a real size on the wall (`tile` in constants/paintFinishes.js), which the wall's texture coordinates are worked out from
// (utils/wallUV.js), so the grain is the same size on a 2 m wall as on a 12 m one. They are drawn a little larger than real paint, so the
// texture can be seen from where the 3D view is usually looked at.
export const PAINT_TEXTURE_SIZE = 256
const SIZE = PAINT_TEXTURE_SIZE

const wrap = (i) => ((i % SIZE) + SIZE) % SIZE

// `height` is the light's view of the surface, in units where 1 is the tallest bump of a picture. Each maker returns a Float32Array of SIZE x SIZE.

// fine grain: grains a couple of pixels across, with a few bigger
function sandHeights(random) {
  return tileableNoise(SIZE, [[128, 1], [64, 0.7], [32, 0.35]], random)
}

// small, even dimples: one to a cell of a jittered grid, so none are missing and none are piled together, each a smooth round dent, no two of one size
const PEEL_CELLS = 26
function peelHeights(random) {
  const h = new Float32Array(SIZE * SIZE)
  const cell = SIZE / PEEL_CELLS
  for (let j = 0; j < PEEL_CELLS; j++) {
    for (let i = 0; i < PEEL_CELLS; i++) {
      const cx = (i + 0.5 + (random() - 0.5) * 0.95) * cell
      const cy = (j + 0.5 + (random() - 0.5) * 0.95) * cell
      const radius = cell * (0.5 + random() * 0.35)
      const depth = 0.55 + random() * 0.45
      for (let y = Math.floor(cy - radius); y <= Math.ceil(cy + radius); y++) {
        for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x++) {
          const d2 = ((x - cx) ** 2 + (y - cy) ** 2) / (radius * radius)
          if (d2 >= 1) continue
          const at = wrap(y) * SIZE + wrap(x)
          h[at] = Math.min(h[at], -depth * (1 - d2) ** 2)
        }
      }
    }
  }
  const broad = tileableNoise(SIZE, [[5, 1], [12, 0.5]], random) // (the surface itself is not quite flat)
  const fine = tileableNoise(SIZE, [[96, 1]], random)
  for (let i = 0; i < h.length; i++) h[i] += broad[i] * 0.06 + fine[i] * 0.06
  return h
}

// bigger soft bumps, like stippled or knocked-down plaster: round, soft-edged blobs of different sizes, flattened where they pile up
const STIPPLE_BLOBS = 110
function stippleHeights(random) {
  const h = new Float32Array(SIZE * SIZE)
  for (let n = 0; n < STIPPLE_BLOBS; n++) {
    const [cx, cy] = [random() * SIZE, random() * SIZE]
    const radius = 9 + random() * 13
    const top = 0.55 + random() * 0.45
    for (let y = Math.floor(cy - radius); y <= Math.ceil(cy + radius); y++) {
      for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x++) {
        const d = Math.hypot(x - cx, y - cy) / radius
        if (d >= 1) continue
        const at = wrap(y) * SIZE + wrap(x)
        h[at] += top * (0.5 + 0.5 * Math.cos(d * Math.PI)) // (a soft round bump)
      }
    }
  }
  for (let i = 0; i < h.length; i++) h[i] = Math.min(h[i], 0.9) // (flat-topped where they pile up)
  const fine = tileableNoise(SIZE, [[64, 1]], random)
  for (let i = 0; i < h.length; i++) h[i] += fine[i] * 0.05
  return h
}

// how each picture is made: its heights, and how steep the bumps are (`slope`: the tilt of the surface for a height change of 1 over one pixel)
export const PAINT_TEXTURES = {
  sand: { heights: sandHeights, slope: 0.16, seed: 0x5a17d },
  peel: { heights: peelHeights, slope: 0.33, seed: 0x0ea9e1 },
  stipple: { heights: stippleHeights, slope: 1.0, seed: 0x571bb1e },
}

// the heights of a picture (for checking it), or null for a name that is not one
export function paintHeights(name, size = SIZE) {
  if (!Object.hasOwn(PAINT_TEXTURES, name) || size !== SIZE) return null
  const { heights, seed } = PAINT_TEXTURES[name]
  return heights(seeded(seed))
}

// A normal map for a picture's heights, as the bytes of an RGBA picture: each pixel leans with the slope of the heights round it (a picture's edges
// look at the pixels on the other side, so it repeats with no seam). Flat is (0.5, 0.5, 1): (128, 128, 255).
export function makePaintData(name) {
  const heights = paintHeights(name)
  if (!heights) return null
  const { slope } = PAINT_TEXTURES[name]
  const data = new Uint8Array(SIZE * SIZE * 4)
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const dx = (heights[y * SIZE + wrap(x + 1)] - heights[y * SIZE + wrap(x - 1)]) * 0.5 * slope * 6
      const dy = (heights[wrap(y + 1) * SIZE + x] - heights[wrap(y - 1) * SIZE + x]) * 0.5 * slope * 6
      const length = Math.hypot(dx, dy, 1)
      const at = (y * SIZE + x) * 4
      data[at] = Math.round((0.5 - (dx / length) * 0.5) * 255)
      data[at + 1] = Math.round((0.5 - (dy / length) * 0.5) * 255)
      data[at + 2] = Math.round((0.5 + (1 / length) * 0.5) * 255)
      data[at + 3] = 255
    }
  }
  return { size: SIZE, data }
}

// ONE texture for each picture, shared by every wall that has it (never one per wall or per room), made the first time a wall wants it. It repeats once
// per picture, because the walls' texture coordinates are already in pictures (see utils/wallUV.js). `holders` counts the walls using it; when the
// last lets go the picture is taken off the graphics card (the texture itself is kept, and goes back on if a wall wants it again).
const shared = new Map() // name -> { texture, holders }

function makeTexture(name) {
  const { size, data } = makePaintData(name)
  const texture = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter // (the bumps fade out to a flat wall as they get too small to see, instead of shimmering)
  texture.generateMipmaps = true
  texture.colorSpace = NoColorSpace // (a direction, not a colour)
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

// the shared texture of a picture (made on first use); null for a name we do not have
export function sharedPaintTexture(name) {
  if (!name || !Object.hasOwn(PAINT_TEXTURES, name)) return null
  if (!shared.has(name)) shared.set(name, { texture: makeTexture(name), holders: 0 })
  return shared.get(name).texture
}

// a wall starts using a picture; returns what it calls when it stops
export function holdPaintTexture(name) {
  const entry = shared.get(name)
  if (!entry) return () => {}
  entry.holders += 1
  let held = true
  return () => {
    if (!held) return
    held = false
    entry.holders -= 1
    if (entry.holders <= 0) entry.texture.dispose()
  }
}

// how many walls use each picture right now, and how many pictures have been made (for testing and measuring)
export const paintTextureHolders = () => Object.fromEntries([...shared].map(([name, entry]) => [name, entry.holders]))
export const paintTexturesMade = () => shared.size
