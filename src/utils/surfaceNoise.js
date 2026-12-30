// Tools for drawing the "worn" surfaces (utils/wallSurfaces.js, utils/floorSurfaces.js) one pixel at a time, with no canvas and no library, so a
// drawing can be checked in a test. Everything here works on flat Float32Array pictures (`width * height` numbers, row by row, the top row first) and
// everything WRAPS round the edges: what leaves the right edge comes back in at the left, and the same top to bottom, so a picture made from these
// tools repeats with no seam. Nothing here uses Math.random: every choice comes from the `random` function a drawing is given (`seeded(seed)`), so a
// surface looks the same every time it is drawn from the same seed, and different from another seed.
//
// The rules the surfaces follow: nothing repeats, nothing is perfectly clean, straight or evenly spaced, no edge is razor sharp, no colour is pure.

// The level every drawing is centred on. The picture is multiplied by the wall or floor colour a person picked, so a picture whose average were
// darker or lighter than this would shift that colour: every finished drawing is moved to have exactly this average in each of red, green and blue.
// (A little under white, so there is room for lighter marks as well as darker ones.)
export const NEUTRAL_LEVEL = 0.9

// a small deterministic random generator: the same seed always gives the same numbers, from 0 up to (not including) 1
export function seeded(seed) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const clamp = (value, low, high) => (value < low ? low : value > high ? high : value)
export const smoothstep = (edge0, edge1, x) => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}
export const mix = (a, b, t) => a + (b - a) * t
// n wrapped into 0 .. size (also for a negative n)
export const wrap = (n, size) => ((n % size) + size) % size
// the shortest way between two places on a wrapping line of `size`
export const wrappedGap = (a, b, size) => {
  const d = wrap(a - b, size)
  return d > size / 2 ? d - size : d
}
export const pick = (random, list) => list[Math.floor(random() * list.length) % list.length]
export const between = (random, low, high) => low + random() * (high - low)

// ---- smooth noise

const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10)

// Smooth random numbers from 0 to 1 over `width x height`, made from a lattice of `cellsX x cellsY` random values that wraps, so it is smooth across
// the picture's edges too. A big cell count makes fine grain, a small one slow soft changes, and different counts across and down make streaks
// (many cells down and few across is a run of fine horizontal lines).
export function noiseField(width, height, cellsX, cellsY, random) {
  cellsX = Math.max(1, Math.round(cellsX))
  cellsY = Math.max(1, Math.round(cellsY))
  const lattice = new Float32Array(cellsX * cellsY)
  for (let i = 0; i < lattice.length; i++) lattice[i] = random()
  const spans = (size, cells) => {
    const first = new Int32Array(size)
    const second = new Int32Array(size)
    const weight = new Float32Array(size)
    for (let n = 0; n < size; n++) {
      const g = (n / size) * cells
      const i = Math.floor(g)
      first[n] = i % cells
      second[n] = (i + 1) % cells
      weight[n] = fade(g - i)
    }
    return { first, second, weight }
  }
  const across = spans(width, cellsX)
  const down = spans(height, cellsY)
  const out = new Float32Array(width * height)
  for (let y = 0; y < height; y++) {
    const row0 = down.first[y] * cellsX
    const row1 = down.second[y] * cellsX
    const wy = down.weight[y]
    for (let x = 0; x < width; x++) {
      const wx = across.weight[x]
      const x0 = across.first[x]
      const x1 = across.second[x]
      const top = lattice[row0 + x0] + (lattice[row0 + x1] - lattice[row0 + x0]) * wx
      const bottom = lattice[row1 + x0] + (lattice[row1 + x1] - lattice[row1 + x0]) * wx
      out[y * width + x] = top + (bottom - top) * wy
    }
  }
  return out
}

// Layers of noise, each with twice the detail and (by `gain`) half the strength of the one before: soft large changes with finer ones on top, the way
// real surfaces are blotchy at every size. From about 0 to 1, centred on 0.5.
export function fbm(width, height, cellsX, cellsY, octaves, random, gain = 0.5) {
  const out = new Float32Array(width * height)
  let strength = 1
  let total = 0
  for (let o = 0; o < octaves; o++) {
    const layer = noiseField(width, height, cellsX * 2 ** o, cellsY * 2 ** o, random)
    for (let i = 0; i < out.length; i++) out[i] += layer[i] * strength
    total += strength
    strength *= gain
  }
  for (let i = 0; i < out.length; i++) out[i] /= total
  return out
}

export function meanOf(field) {
  let sum = 0
  for (let i = 0; i < field.length; i++) sum += field[i]
  return sum / field.length
}

// Moves a picture to average 0 and spread 1 (in place), so how strongly it is used is a plain number at the place it is used: `field * 0.02` is
// "a little over a fiftieth, up or down". Returns the same picture.
export function signed(field) {
  const mean = meanOf(field)
  let squares = 0
  for (let i = 0; i < field.length; i++) squares += (field[i] - mean) ** 2
  const spread = Math.sqrt(squares / field.length) || 1
  for (let i = 0; i < field.length; i++) field[i] = (field[i] - mean) / spread
  return field
}

// a line of `size` smooth random numbers from 0 to 1 that wraps (the noise along one edge: where a damp line or a board edge wanders)
export function noiseLine(size, cells, random) {
  return noiseField(size, 1, cells, 1, random)
}

// ---- marks that wrap

// Puts a soft round (or oval) mark on a picture: strongest in the middle, fading to nothing at `rx` across and `ry` down. `amount` is added there
// (or, with `strongest`, the picture keeps whichever is larger, so marks that overlap do not pile up). Wraps round the edges.
export function stamp(field, width, height, cx, cy, rx, ry, amount, strongest = false) {
  const x0 = Math.floor(cx - rx)
  const x1 = Math.ceil(cx + rx)
  const y0 = Math.floor(cy - ry)
  const y1 = Math.ceil(cy + ry)
  for (let y = y0; y <= y1; y++) {
    const dy = (y + 0.5 - cy) / ry
    const row = wrap(y, height) * width
    for (let x = x0; x <= x1; x++) {
      const dx = (x + 0.5 - cx) / rx
      const d = dx * dx + dy * dy
      if (d >= 1) continue
      const value = amount * (1 - d) * (1 - d)
      const at = row + wrap(x, width)
      if (strongest) {
        if (value > field[at]) field[at] = value
      } else field[at] += value
    }
  }
}

// a path that wanders: `length` pixels long from (x, y) heading `angle`, turning a little at every step (`turn`, in radians) so it is never straight
export function wanderPath(random, x, y, angle, length, { step = 1.5, turn = 0.3 } = {}) {
  const points = [[x, y]]
  let heading = angle
  for (let travelled = 0; travelled < length; travelled += step) {
    heading += (random() - 0.5) * turn
    x += Math.cos(heading) * step
    y += Math.sin(heading) * step
    points.push([x, y])
  }
  return points
}

// Draws along a path (a row of soft round marks). `taper` makes the mark thinner and fainter towards the end: 0 for none, 1 for fading to nothing.
export function strokePath(field, width, height, points, radius, amount, { taper = 0, strongest = true } = {}) {
  const last = Math.max(1, points.length - 1)
  points.forEach(([x, y], i) => {
    const t = 1 - taper * (i / last)
    stamp(field, width, height, x, y, Math.max(0.6, radius * t), Math.max(0.6, radius * t), amount * t, strongest)
  })
}

// ---- finishing

// Moves a picture so its average is `target` (in place), then clips it to 0..1 and moves it once more for what the clipping took off. Returns it.
export function centre(field, target = NEUTRAL_LEVEL) {
  for (let pass = 0; pass < 3; pass++) {
    const shift = target - meanOf(field)
    for (let i = 0; i < field.length; i++) field[i] = clamp(field[i] + shift, 0, 1)
    if (Math.abs(shift) < 0.0005) break
  }
  return field
}

// red, green and blue pictures (each centred on NEUTRAL_LEVEL, so the colour a person picks is what the surface averages out to) as the
// RGBA bytes a canvas takes
export function toPixels(width, height, red, green, blue) {
  ;[red, green, blue].forEach((plane) => centre(plane))
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = Math.round(red[i] * 255)
    data[i * 4 + 1] = Math.round(green[i] * 255)
    data[i * 4 + 2] = Math.round(blue[i] * 255)
    data[i * 4 + 3] = 255
  }
  return { width, height, data }
}

// a surface drawn in greys only: the same picture in all three
export const toGreyPixels = (width, height, level) => toPixels(width, height, level, Float32Array.from(level), Float32Array.from(level))
