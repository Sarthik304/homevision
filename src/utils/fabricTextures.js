// The cloth of upholstered furniture, as small pictures made from numbers (no files, no canvas, so they can be checked without a browser):
// a woven upholstery fabric, fine cotton for bedding, a quilted cover, and a deep pile (a rug, a pouf). Each is a square of 256 x 256 points
// that repeats with no seam, and is used twice by the material: as the colour (a multiplier close to 1, so the colour you pick still reads as that
// colour, darker only between the threads) and as the bumps (the same numbers, read as height). One picture of each for the whole 3D view, made the
// first time something wants it and taken off the graphics card when the last user lets go, like the Natural look's pictures.
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RGBAFormat, RepeatWrapping, UnsignedByteType } from 'three'

export const FABRIC_SIZE = 256

// a small seeded random stream (the same numbers every time)
function stream(seed) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// a value for every point, from a function of (x, y), as a flat array
function field(fn) {
  const values = new Float32Array(FABRIC_SIZE * FABRIC_SIZE)
  for (let y = 0; y < FABRIC_SIZE; y++) for (let x = 0; x < FABRIC_SIZE; x++) values[y * FABRIC_SIZE + x] = fn(x, y)
  return values
}

// smooth random variation that repeats, in blobs rather than stripes: a random value at each corner of a `cells` x `cells` lattice, blended
// smoothly, at a few scales (from `minCells` to `maxCells` a side, each finer one half as strong); -1 to 1
function waves(seed, octaves, minCells, maxCells) {
  const rand = stream(seed)
  const layers = []
  let cells = minCells
  let weight = 1
  for (let k = 0; k < octaves && cells <= maxCells; k++) {
    layers.push({ cells, weight, values: Array.from({ length: cells * cells }, () => rand() * 2 - 1) })
    cells *= 2
    weight *= 0.55
  }
  const total = layers.reduce((sum, l) => sum + l.weight, 0)
  const smooth = (t) => t * t * (3 - 2 * t)
  return (x, y) =>
    layers.reduce((sum, { cells: n, weight: w, values }) => {
      const gx = (x / FABRIC_SIZE) * n
      const gy = (y / FABRIC_SIZE) * n
      const x0 = Math.floor(gx)
      const y0 = Math.floor(gy)
      const fx = smooth(gx - x0)
      const fy = smooth(gy - y0)
      const at = (i, j) => values[(((j % n) + n) % n) * n + (((i % n) + n) % n)]
      const top = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx
      const bottom = at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx
      return sum + w * (top * (1 - fy) + bottom * fy)
    }, 0) / total
}

// where the threads' edges fall along one direction: widths that wander (0.6 to 1.4 of `cell`) and still add up to the whole square, so
// the picture repeats and yet has no regular beat in it (a perfectly even weave turns into stripes of moire on a screen)
function threadEdges(cell, rand) {
  const count = FABRIC_SIZE / cell
  const widths = Array.from({ length: count }, () => 0.6 + rand() * 0.8)
  const total = widths.reduce((a, b) => a + b, 0)
  let at = 0
  return widths.map((w) => {
    const from = at
    at += (w / total) * FABRIC_SIZE
    return [from, at]
  })
}

// the thread that point `v` is in: { index, from, to }
function threadAt(edges, v) {
  let lo = 0
  let hi = edges.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (edges[mid][0] <= v) lo = mid
    else hi = mid - 1
  }
  return { index: lo, from: edges[lo][0], to: edges[lo][1] }
}

// plain weave: each thread goes over, then under, the threads across it. `slub` is how uneven the threads are.
function weave(cell, seed, slub) {
  const rand = stream(seed)
  const columns = threadEdges(cell, rand)
  const rows = threadEdges(cell, rand)
  const warp = columns.map(() => 1 + (rand() - 0.5) * slub) // how high each thread rides
  const weft = rows.map(() => 1 + (rand() - 0.5) * slub)
  return (x, y) => {
    const col = threadAt(columns, x)
    const row = threadAt(rows, y)
    const across = Math.sin((Math.PI * (x - col.from)) / (col.to - col.from))
    const along = Math.sin((Math.PI * (y - row.from)) / (row.to - row.from))
    const over = (col.index + row.index) % 2 === 0
    const h = over ? across * (0.62 + 0.38 * along) * warp[col.index] : along * (0.62 + 0.38 * across) * weft[row.index]
    return Math.min(1, Math.max(0, h))
  }
}

// height (0..1) and colour multiplier, from the height, the looseness of the gaps and any extra shading
function pack(height, { floor, gain, shade = null }) {
  const data = new Uint8Array(FABRIC_SIZE * FABRIC_SIZE * 4)
  const colour = height.map((h, k) => {
    const x = k % FABRIC_SIZE
    const y = (k - x) / FABRIC_SIZE
    return (floor + gain * h) * (shade ? 1 + shade(x, y) : 1)
  })
  const mean = colour.reduce((a, b) => a + b, 0) / colour.length
  colour.forEach((c, k) => {
    const v = Math.max(0, Math.min(255, Math.round((c / mean) * 0.94 * 255))) // (centred so the colour you pick reads as itself, a shade down)
    data[k * 4] = v
    data[k * 4 + 1] = v
    data[k * 4 + 2] = v
    data[k * 4 + 3] = 255
  })
  return { size: FABRIC_SIZE, data }
}

// upholstery: a coarse woven cloth with slubs, and a slow unevenness in the dye
export function makeWeaveData() {
  const thread = weave(6, 11, 0.35)
  const slubs = waves(7, 3, 16, 64) // lumps in the yarn
  const fine = field((x, y) => Math.min(1, Math.max(0, thread(x, y) * 0.6 + 0.2 + slubs(x, y) * 0.2)))
  const mottle = waves(5, 3, 4, 16)
  return pack(fine, { floor: 0.8, gain: 0.26, shade: (x, y) => mottle(x, y) * 0.05 })
}

// bedding: a fine cotton weave, with soft creases where it has been lain on
export function makeCottonData() {
  const thread = weave(3, 23, 0.2)
  const crease = waves(9, 3, 3, 12)
  const height = field((x, y) => Math.min(1, Math.max(0, thread(x, y) * 0.3 + 0.45 + crease(x, y) * 0.18)))
  return pack(height, { floor: 0.84, gain: 0.2, shade: (x, y) => crease(x, y) * 0.02 })
}

// a quilted cover: a lattice of diamonds stitched down, each one puffed up between its stitches
export function makeQuiltData() {
  const thread = weave(3, 31, 0.2)
  const period = FABRIC_SIZE / 2 // (the stitching runs along both diagonals, twice across the square, so it repeats)
  const height = field((x, y) => {
    const a = Math.abs((((x + y) % period) + period) % period - period / 2) // 0 at a stitch line, period/2 in the middle of a diamond
    const b = Math.abs((((x - y) % period) + period) % period - period / 2)
    const fromStitch = Math.min(a, b) // (diagonal distance)
    const lift = Math.min(1, fromStitch / (period / 2)) // 0..1
    const dome = Math.sin((lift * Math.PI) / 2) ** 0.7
    const stitched = fromStitch < 1.6 ? fromStitch / 1.6 : 1 // the thread pulling the cloth in
    return Math.min(1, dome * stitched * 0.9 + thread(x, y) * 0.1)
  })
  return pack(height, { floor: 0.62, gain: 0.42 })
}

// a deep pile (a rug, a pouf): fibres standing at random, a little stronger along one way, and patchy where they lean
export function makePileData() {
  const rand = stream(47)
  const fibres = field(() => rand())
  const blur = (source, radius) => {
    const out = new Float32Array(source.length)
    for (let y = 0; y < FABRIC_SIZE; y++) {
      for (let x = 0; x < FABRIC_SIZE; x++) {
        let sum = 0
        let n = 0
        for (let d = -radius; d <= radius; d++) {
          sum += source[y * FABRIC_SIZE + ((x + d + FABRIC_SIZE) % FABRIC_SIZE)]
          n++
        }
        out[y * FABRIC_SIZE + x] = sum / n
      }
    }
    return out
  }
  const soft = blur(fibres, 1)
  const height = field((x, y) => Math.min(1, Math.max(0, 0.5 + (soft[y * FABRIC_SIZE + x] - 0.5) * 2.4)))
  const patches = waves(3, 3, 4, 16)
  return pack(height, { floor: 0.7, gain: 0.34, shade: (x, y) => patches(x, y) * 0.06 })
}

// ---- the shared textures

export const FABRICS = {
  weave: { make: makeWeaveData, tile: 0.2 }, // metres one repeat of the picture covers
  cotton: { make: makeCottonData, tile: 0.4 },
  quilt: { make: makeQuiltData, tile: 0.5 },
  pile: { make: makePileData, tile: 0.35 },
}
const shared = new Map() // name -> { texture, holders }

function makeTexture(name) {
  const { size, data } = FABRICS[name].make()
  const texture = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.colorSpace = NoColorSpace // (a multiplier and a height, not a colour to decode)
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}

// the shared texture of a cloth (made on first use); null for a name we do not have
export function sharedFabricTexture(name) {
  if (!FABRICS[name]) return null
  if (!shared.has(name)) shared.set(name, { texture: makeTexture(name), holders: 0 })
  return shared.get(name).texture
}

// a part starts using a cloth's picture; returns what it calls when it stops (the last to stop takes the picture off the graphics card)
export function holdFabricTexture(name) {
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

export const fabricTextureHolders = () => Object.fromEntries([...shared].map(([name, entry]) => [name, entry.holders]))
