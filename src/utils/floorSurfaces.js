import { NEUTRAL_LEVEL, between, clamp, fbm, meanOf, mix, noiseField, noiseLine, pick, seeded, signed, smoothstep, stamp, strokePath, toPixels, wanderPath, wrap, wrappedGap } from './surfaceNoise'

// The four outdoor-style floors: poured concrete, flagstone paving, gravel and lawn (constants/floors.js). Drawn pixel by pixel from a seed, the way the
// worn wall finishes are (utils/wallSurfaces.js), as pictures that repeat with no seam and are bigger than the old floor patterns: each covers
// 2 to 3 metres (`metres` below), so a joint grid of 1.5 m or a lawn with no visible repeat fits. The room's floor colour multiplies the picture, so
// each averages out to the same light level (NEUTRAL_LEVEL) and keeps the colour a person picks.
//
// Real ground is uneven: slabs poured on different days are a different tone, flagstones are each their own shade with worn edges and mossy joints,
// gravel is a spill of stones in several greys and browns with a little shadow under each, grass is many tones, many blades, in no direction in
// particular. They are drawn patterns, not photographs.

const SIZE = 512

// the same picture scaled so its average is `target` (keeps how strong the marks are, rather than adding a flat amount that would flatten them), but
// not so much that more than about 2 in 100 of its lightest points go past white: toPixels then moves the rest of the way
function scaleTo(plane, target = NEUTRAL_LEVEL) {
  const sample = []
  for (let i = 0; i < plane.length; i += 7) sample.push(plane[i])
  sample.sort((a, b) => a - b)
  const bright = sample[Math.floor(sample.length * 0.98)] || 1
  const gain = Math.min(target / (meanOf(plane) || 1), 1 / bright)
  for (let i = 0; i < plane.length; i++) plane[i] *= gain
  return plane
}

// ---- poured concrete: 3 m across, slabs 1.5 m with a sawn joint between them
function drawConcrete(random) {
  const w = SIZE
  const h = SIZE
  const slab = w / 2
  const edge = 128 // the joints are a quarter of the way in, so the picture's own edge falls in the middle of a slab
  const wobbleX = noiseLine(h, 5, random)
  const wobbleY = noiseLine(w, 5, random)
  const jointX = (y) => [edge + (wobbleX[y] - 0.5) * 1.6, edge + slab + (wobbleX[y] - 0.5) * 1.6]
  const jointY = (x) => [edge + (wobbleY[x] - 0.5) * 1.6, edge + slab + (wobbleY[x] - 0.5) * 1.6]
  const slabTone = [
    [(random() - 0.5) * 0.08, (random() - 0.5) * 0.08],
    [(random() - 0.5) * 0.08, (random() - 0.5) * 0.08],
  ]
  const trowel = signed(fbm(w, h, 3, 3, 3, random))
  const finish = signed(fbm(w, h, 9, 9, 3, random))
  const grit = signed(noiseField(w, h, 170, 170, random))
  const pores = new Float32Array(w * h)
  for (let n = 0; n < 1500; n++) {
    const r = between(random, 0.7, 1.5)
    stamp(pores, w, h, random() * w, random() * h, r, r, between(random, 0.08, 0.2))
  }
  const flecks = new Float32Array(w * h)
  for (let n = 0; n < 600; n++) {
    const r = between(random, 0.8, 1.5)
    stamp(flecks, w, h, random() * w, random() * h, r, r, between(random, 0.03, 0.07))
  }
  // stains: oil that dripped, rust, and the tide marks of water that stood and dried
  const oil = new Float32Array(w * h)
  const rust = new Float32Array(w * h)
  const tideMark = new Float32Array(w * h)
  const tideRing = new Float32Array(w * h)
  const shape = signed(fbm(w, h, 12, 12, 3, random))
  for (let n = 0; n < 4; n++) {
    const r = between(random, 9, 26)
    stamp(oil, w, h, random() * w, random() * h, r, r * between(random, 0.7, 1), between(random, 0.6, 1))
  }
  for (let n = 0; n < 3; n++) {
    const r = between(random, 7, 20)
    stamp(rust, w, h, random() * w, random() * h, r, r * between(random, 0.6, 1), between(random, 0.5, 1))
  }
  for (let n = 0; n < 3; n++) {
    const [cx, cy, r] = [Math.round(random() * w), Math.round(random() * h), between(random, 28, 64)]
    const [ox, oy] = [Math.floor(random() * w), Math.floor(random() * h)]
    const reach = Math.ceil(r * 1.5)
    for (let dy = -reach; dy <= reach; dy++)
      for (let dx = -reach; dx <= reach; dx++) {
        const value = 1 - Math.hypot(dx, dy) / r + 0.35 * shape[wrap(cy + dy + oy, h) * w + wrap(cx + dx + ox, w)]
        const at = wrap(cy + dy, h) * w + wrap(cx + dx, w)
        tideMark[at] = Math.max(tideMark[at], smoothstep(0, 0.3, value))
        tideRing[at] = Math.max(tideRing[at], Math.exp(-(((value - 0.04) / 0.045) ** 2)))
      }
  }
  // hairline cracks, some running out of the corner where joints cross, with moss in a few
  const cracks = new Float32Array(w * h)
  const moss = new Float32Array(w * h)
  const corners = [[edge, edge], [edge + slab, edge], [edge, edge + slab], [edge + slab, edge + slab]]
  for (let n = 0; n < 5; n++) {
    const [sx, sy] = n < 3 ? corners[Math.floor(random() * 4)] : [random() * w, random() * h]
    const path = wanderPath(random, sx, sy, random() * Math.PI * 2, between(random, 110, 250), { step: 1.4, turn: 0.45 })
    strokePath(cracks, w, h, path, 1.25, 1, { taper: 0.6 })
    const branch = wanderPath(random, ...path[Math.floor(random() * path.length * 0.6)], random() * Math.PI * 2, between(random, 40, 90), { step: 1.4, turn: 0.5 })
    strokePath(cracks, w, h, branch, 1.1, 0.85, { taper: 0.7 })
    if (n < 2)
      path.forEach(([x, y], i) => {
        if (i % 3 === 0 && random() < 0.5) {
          const r = between(random, 1.5, 3.6)
          stamp(moss, w, h, x + (random() - 0.5) * 3, y + (random() - 0.5) * 3, r, r, 1, true)
        }
      })
  }

  const red = new Float32Array(w * h)
  const green = new Float32Array(w * h)
  const blue = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    const [xa, xb] = jointX(y)
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const [ya, yb] = jointY(x)
      const col = x >= xa && x < xb ? 0 : 1
      const row = y >= ya && y < yb ? 0 : 1
      let value = 0.9 + slabTone[row][col] + trowel[i] * 0.026 + finish[i] * 0.02 + grit[i] * 0.03 + (random() - 0.5) * 0.026
      const d = Math.min(Math.abs(wrappedGap(x, xa, w)), Math.abs(wrappedGap(x, xb, w)), Math.abs(wrappedGap(y, ya, h)), Math.abs(wrappedGap(y, yb, h)))
      value -= 0.3 * Math.exp(-((d / 1.25) ** 2)) + 0.05 * Math.exp(-((d / 6) ** 2)) // the sawn groove, and the dirt that gathers along it
      value -= pores[i] - flecks[i]
      let [r, g, b] = [1, 1, 1]
      value -= 0.1 * oil[i] + 0.05 * rust[i] + 0.045 * tideMark[i] + 0.06 * tideRing[i]
      g -= 0.05 * rust[i] + 0.02 * tideMark[i]
      b -= 0.14 * rust[i] + 0.05 * tideMark[i] + 0.06 * tideRing[i]
      value -= 0.4 * cracks[i]
      value -= 0.07 * moss[i]
      r -= 0.1 * moss[i]
      b -= 0.13 * moss[i]
      red[i] = value * r
      green[i] = value * g
      blue[i] = value * b
    }
  }
  return toPixels(w, h, red, green, blue)
}

// ---- flagstone paving: 3 m across, irregular slabs (about 7 across), each its own shade, with worn edges and joints that are mossy in places
const STONES_ACROSS = 7

function drawFlagstone(random) {
  const w = SIZE
  const h = SIZE
  const n = STONES_ACROSS
  const cell = w / n
  const stones = Array.from({ length: n * n }, (_, id) => {
    const [gx, gy] = [id % n, Math.floor(id / n)]
    const tint = pick(random, [[1, 0.98, 0.94], [0.96, 0.98, 1], [1, 0.96, 0.9], [0.98, 0.99, 0.97], [1, 0.95, 0.9]])
    return {
      x: (gx + 0.5 + (random() - 0.5) * 0.84) * cell,
      y: (gy + 0.5 + (random() - 0.5) * 0.84) * cell,
      tone: between(random, 0.72, 0.99),
      tint,
      tilt: (random() - 0.5) * 0.11,
      tiltAngle: random() * Math.PI * 2,
    }
  })
  const mossy = (a, b) => {
    const [low, high] = a < b ? [a, b] : [b, a]
    return ((Math.imul(low + 1, 73856093) ^ Math.imul(high + 1, 19349663)) >>> 0) % 100 < 22
  }
  const surface = signed(fbm(w, h, 8, 8, 3, random))
  const mid = signed(fbm(w, h, 24, 24, 3, random))
  const grain = signed(noiseField(w, h, 130, 130, random))
  const jointWidth = signed(fbm(w, h, 10, 10, 2, random))
  const soil = signed(fbm(w, h, 40, 40, 2, random))
  const sparkle = new Float32Array(w * h)
  for (let k = 0; k < 500; k++) stamp(sparkle, w, h, random() * w, random() * h, 1, 1, between(random, 0.04, 0.1))

  const red = new Float32Array(w * h)
  const green = new Float32Array(w * h)
  const blue = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    const gy = Math.floor(y / cell)
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const gx = Math.floor(x / cell)
      let best = 1e9
      let second = 1e9
      let firstId = 0
      let nextId = 0
      let firstX = 0
      let firstY = 0
      let nextX = 0
      let nextY = 0
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const id = wrap(gy + oy, n) * n + wrap(gx + ox, n)
          const near = stones[id]
          const px = near.x + (gx + ox - wrap(gx + ox, n)) * cell // the stone as it sits next to this pixel, when it is across the picture's edge
          const py = near.y + (gy + oy - wrap(gy + oy, n)) * cell
          const d = (x - px) ** 2 + (y - py) ** 2
          if (d < best) {
            second = best
            nextId = firstId
            nextX = firstX
            nextY = firstY
            best = d
            firstId = id
            firstX = px
            firstY = py
          } else if (d < second) {
            second = d
            nextId = id
            nextX = px
            nextY = py
          }
        }
      }
      const gap = Math.hypot(firstX - nextX, firstY - nextY) || 1
      const edge = (second - best) / (2 * gap) // how far this pixel is from the joint with its next-nearest stone
      const s = stones[firstId]
      const jw = 2.1 + 0.8 * jointWidth[i]
      const into = edge - jw
      const onStone = smoothstep(-0.8, 0.8, into)
      // the stone's own face: its shade, a gentle tilt, surface and grain
      let stone = s.tone + (s.tilt * ((x - firstX) * Math.cos(s.tiltAngle) + (y - firstY) * Math.sin(s.tiltAngle))) / (cell / 2)
      stone += surface[i] * 0.05 * (0.5 + 0.8 * Math.abs(s.tilt) * 9) + mid[i] * 0.025 + grain[i] * 0.03 + sparkle[i]
      if (into > 0) stone += -0.1 * Math.exp(-into / 2.4) + 0.03 * Math.exp(-(((into - 7) / 4.5) ** 2)) // a rounded, shaded edge, and a worn paler band inside it
      // the joint: soil between the stones, with moss in some
      let joint = 0.5 + soil[i] * 0.04
      const withMoss = mossy(firstId, nextId)
      const mossAmount = withMoss ? smoothstep(6, 0, Math.max(0, into)) * (0.6 + 0.4 * smoothstep(-1, 1, soil[i])) : 0
      const [cr, cg, cb] = s.tint
      let r = mix(0.96 * joint, stone * cr, onStone)
      let g = mix(0.9 * joint, stone * cg, onStone)
      let b = mix(0.8 * joint, stone * cb, onStone)
      if (mossAmount > 0) {
        r = mix(r, 0.44, mossAmount * 0.85)
        g = mix(g, 0.52, mossAmount * 0.85)
        b = mix(b, 0.26, mossAmount * 0.85)
      }
      red[i] = r
      green[i] = g
      blue[i] = b
    }
  }
  return toPixels(w, h, scaleTo(red), scaleTo(green), scaleTo(blue))
}

// ---- gravel: 2 m across, a spill of small stones, each lit from the top left with a little shadow under it
const GRAVEL_METRES = 2

function drawGravel(random) {
  const w = SIZE
  const h = SIZE
  const red = new Float32Array(w * h).fill(0.36)
  const green = new Float32Array(w * h).fill(0.34)
  const blue = new Float32Array(w * h).fill(0.31)
  // sand and dust in the gaps
  for (let k = 0; k < 40000; k++) {
    const at = Math.floor(random() * w * h)
    const level = between(random, 0.3, 0.8)
    red[at] = level * 1.02
    green[at] = level * 0.97
    blue[at] = level * 0.88
  }
  // each kind of stone: how often, its light level and its colour
  const kinds = [
    { share: 0.42, low: 0.7, high: 1.05, colour: [0.97, 0.98, 1] }, // grey
    { share: 0.2, low: 0.62, high: 0.95, colour: [1, 0.88, 0.74] }, // brown
    { share: 0.15, low: 0.8, high: 1.1, colour: [1, 0.94, 0.82] }, // tan
    { share: 0.08, low: 0.95, high: 1.15, colour: [1, 1, 0.98] }, // pale quartz
    { share: 0.15, low: 0.5, high: 0.72, colour: [0.92, 0.94, 0.98] }, // dark slate
  ]
  const light = [-0.5, -0.58, 0.64]
  const count = 15500
  for (let k = 0; k < count; k++) {
    let roll = random()
    const kind = kinds.find((candidate) => (roll -= candidate.share) < 0) ?? kinds[0]
    const tone = between(random, kind.low, kind.high)
    const r = 2.1 + 3.7 * random() ** 1.8
    const squash = between(random, 0.6, 1)
    const angle = random() * Math.PI
    const [cx, cy] = [random() * w, random() * h]
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
    const reach = Math.ceil(r) + 2
    const [x0, y0] = [Math.round(cx), Math.round(cy)]
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const at = wrap(y0 + dy, h) * w + wrap(x0 + dx, w)
        const [ex, ey] = [x0 + dx - cx, y0 + dy - cy]
        // the shadow it throws, down and to the right
        const [sx, sy] = [ex - r * 0.5, ey - r * 0.62]
        const shadow = (sx * cos + sy * sin) ** 2 / (r * r) + (-sx * sin + sy * cos) ** 2 / (r * squash) ** 2
        if (shadow < 1) {
          const dark = 1 - 0.4 * (1 - shadow) ** 0.7
          red[at] *= dark
          green[at] *= dark
          blue[at] *= dark
        }
        const u = (ex * cos + ey * sin) / r
        const v = (-ex * sin + ey * cos) / (r * squash)
        const d2 = u * u + v * v
        if (d2 >= 1.2) continue
        const cover = smoothstep(1.08, 0.86, Math.sqrt(d2))
        const nz = Math.sqrt(Math.max(0.04, 1 - d2))
        const [nx, ny] = [u * cos - v * sin, u * sin + v * cos]
        const lit = clamp(nx * light[0] + ny * light[1] + nz * light[2], 0, 1.2)
        const level = tone * (0.5 + 0.55 * lit)
        red[at] = mix(red[at], level * kind.colour[0], cover)
        green[at] = mix(green[at], level * kind.colour[1], cover)
        blue[at] = mix(blue[at], level * kind.colour[2], cover)
      }
    }
  }
  return toPixels(w, h, scaleTo(red), scaleTo(green), scaleTo(blue))
}

// ---- lawn: 3 m across; many tones from blue-green to straw, fine blades in every direction, clover, worn thin patches and darker tufts. No stripes.
const GRASS_COLOURS = [
  [0, [0.78, 0.94, 0.9]], // blue-green
  [0.32, [0.86, 1, 0.78]], // the usual green
  [0.62, [0.95, 1, 0.66]], // sunlit and yellowing
  [1, [1, 0.92, 0.58]], // straw
]
function grassColour(t) {
  let k = 0
  while (k < GRASS_COLOURS.length - 2 && t > GRASS_COLOURS[k + 1][0]) k++
  const [t0, c0] = GRASS_COLOURS[k]
  const [t1, c1] = GRASS_COLOURS[k + 1]
  const f = clamp((t - t0) / (t1 - t0), 0, 1)
  return [mix(c0[0], c1[0], f), mix(c0[1], c1[1], f), mix(c0[2], c1[2], f)]
}

function drawGrass(random) {
  const w = SIZE
  const h = SIZE
  // where the lawn is which tone: mostly green, some bluer places and a few dry straw ones
  const tone = signed(fbm(w, h, 3, 3, 4, random))
  const dry = signed(fbm(w, h, 2, 2, 3, random))
  const colourAt = new Float32Array(w * h * 3)
  for (let i = 0; i < w * h; i++) {
    const t = mix(clamp(0.34 + 0.17 * tone[i], 0, 0.85), 1, smoothstep(1.2, 2.3, dry[i]) * 0.95)
    const c = grassColour(t)
    colourAt[i * 3] = c[0]
    colourAt[i * 3 + 1] = c[1]
    colourAt[i * 3 + 2] = c[2]
  }
  // worn and thin places, where the soil shows
  const bare = new Float32Array(w * h)
  const edge = signed(fbm(w, h, 30, 30, 3, random))
  for (let k = 0; k < 3; k++) {
    const [cx, cy, r] = [Math.round(random() * w), Math.round(random() * h), between(random, 18, 42)]
    const [ox, oy] = [Math.floor(random() * w), Math.floor(random() * h)]
    const reach = Math.ceil(r * 1.4)
    for (let dy = -reach; dy <= reach; dy++)
      for (let dx = -reach; dx <= reach; dx++) {
        const value = 1 - Math.hypot(dx, dy) / r + 0.4 * edge[wrap(cy + dy + oy, h) * w + wrap(cx + dx + ox, w)]
        const at = wrap(cy + dy, h) * w + wrap(cx + dx, w)
        bare[at] = Math.max(bare[at], smoothstep(0, 0.5, value) * 0.85)
      }
  }
  const soil = [0.82, 0.7, 0.54]
  const red = new Float32Array(w * h)
  const green = new Float32Array(w * h)
  const blue = new Float32Array(w * h)
  const dirt = signed(noiseField(w, h, 90, 90, random))
  for (let i = 0; i < w * h; i++) {
    // between the blades it is dark; where the lawn is worn it is soil
    const under = mix(0.5, 0.62 + dirt[i] * 0.05, bare[i])
    red[i] = under * mix(colourAt[i * 3], soil[0], bare[i])
    green[i] = under * mix(colourAt[i * 3 + 1], soil[1], bare[i])
    blue[i] = under * mix(colourAt[i * 3 + 2], soil[2], bare[i])
  }
  const blade = (x, y, angle, length, shade, colour, curve, alpha) => {
    for (let s = 0; s < length; s++) {
      const a = angle + curve * s
      const px = wrap(Math.round(x + Math.cos(a) * s), w)
      const py = wrap(Math.round(y + Math.sin(a) * s), h)
      const at = py * w + px
      const level = shade * (0.74 + 0.4 * (s / length))
      const mixIn = alpha * (1 - 0.25 * (s / length))
      red[at] = mix(red[at], level * colour[0], mixIn)
      green[at] = mix(green[at], level * colour[1], mixIn)
      blue[at] = mix(blue[at], level * colour[2], mixIn)
    }
  }
  const colourOf = (x, y) => {
    const at = (Math.floor(wrap(y, h)) * w + Math.floor(wrap(x, w))) * 3
    return [colourAt[at], colourAt[at + 1], colourAt[at + 2]]
  }
  for (let k = 0; k < 90000; k++) {
    const [x, y] = [random() * w, random() * h]
    const at = Math.floor(y) * w + Math.floor(x)
    if (random() < bare[at] * 0.93) continue // (grass is thin where it is worn)
    blade(x, y, random() * Math.PI * 2, 5 + Math.floor(random() * 7), between(random, 0.84, 1.16), colourOf(x, y), (random() - 0.5) * 0.12, 0.8)
  }
  // darker tufts: a clump of longer, darker blades fanning out
  for (let k = 0; k < 11; k++) {
    const [cx, cy, r] = [random() * w, random() * h, between(random, 6, 12)]
    stamp(red, w, h, cx, cy, r * 1.4, r * 1.4, -0.06 * NEUTRAL_LEVEL)
    stamp(green, w, h, cx, cy, r * 1.4, r * 1.4, -0.06 * NEUTRAL_LEVEL)
    stamp(blue, w, h, cx, cy, r * 1.4, r * 1.4, -0.06 * NEUTRAL_LEVEL)
    const [cr, cg, cb] = colourOf(cx, cy)
    for (let b = 0; b < 80; b++) {
      const angle = random() * Math.PI * 2
      const spread = random() * 3
      blade(cx + Math.cos(angle) * spread, cy + Math.sin(angle) * spread, angle, 8 + Math.floor(random() * 7), between(random, 0.62, 0.86), [cr * 0.92, cg, cb * 0.95], (random() - 0.5) * 0.1, 0.85)
    }
  }
  // clover: patches of rounder, paler leaves, a few with a white flower
  const patchy = signed(fbm(w, h, 20, 20, 2, random))
  for (let k = 0; k < 10; k++) {
    const [cx, cy, r] = [random() * w, random() * h, between(random, 14, 32)]
    const [ox, oy] = [Math.floor(random() * w), Math.floor(random() * h)]
    const leaves = Math.round(r * r * 0.06)
    for (let l = 0; l < leaves; l++) {
      const angle = random() * Math.PI * 2
      const dist = Math.sqrt(random()) * r
      const [lx, ly] = [cx + Math.cos(angle) * dist, cy + Math.sin(angle) * dist]
      if (1 - dist / r + 0.3 * patchy[wrap(Math.round(ly) + oy, h) * w + wrap(Math.round(lx) + ox, w)] < 0.05) continue
      const lr = between(random, 1.7, 3)
      const reach = Math.ceil(lr) + 1
      const [x0, y0] = [Math.round(lx), Math.round(ly)]
      for (let dy = -reach; dy <= reach; dy++)
        for (let dx = -reach; dx <= reach; dx++) {
          const d = Math.hypot(x0 + dx - lx, y0 + dy - ly) / lr
          if (d >= 1.1) continue
          const at = wrap(y0 + dy, h) * w + wrap(x0 + dx, w)
          const cover = smoothstep(1.1, 0.8, d)
          const level = 1.02 + 0.22 * (1 - d) - 0.14 * (dx > 0 && dy > 0 ? 1 : 0)
          red[at] = mix(red[at], level * 0.9, cover * 0.9)
          green[at] = mix(green[at], level * 1.0, cover * 0.9)
          blue[at] = mix(blue[at], level * 0.62, cover * 0.9)
        }
    }
    if (k % 2 === 0) {
      for (let f = 0; f < 3 + Math.floor(random() * 5); f++) {
        const [fx, fy] = [cx + (random() - 0.5) * r * 1.2, cy + (random() - 0.5) * r * 1.2]
        stamp(red, w, h, fx, fy, 2, 2, 0.5)
        stamp(green, w, h, fx, fy, 2, 2, 0.5)
        stamp(blue, w, h, fx, fy, 2, 2, 0.5)
      }
    }
  }
  // seed heads and dew: single paler points
  for (let k = 0; k < 500; k++) {
    const at = Math.floor(random() * w * h)
    const glint = between(random, 1.05, 1.3)
    red[at] = glint
    green[at] = glint * 0.97
    blue[at] = glint * 0.8
  }
  return toPixels(w, h, scaleTo(red), scaleTo(green), scaleTo(blue))
}

// what each kind is: how many metres its picture covers across and down, and how to draw it from a random generator
export const FLOOR_SURFACES = {
  concrete: { width: SIZE, height: SIZE, metres: 3, seed: 5519, draw: drawConcrete },
  flagstone: { width: SIZE, height: SIZE, metres: 3, seed: 7127, draw: drawFlagstone },
  gravel: { width: SIZE, height: SIZE, metres: GRAVEL_METRES, seed: 6203, draw: drawGravel },
  grass: { width: SIZE, height: SIZE, metres: 3, seed: 9187, draw: drawGrass },
}

// the pixels ({ width, height, data: RGBA bytes }) of a floor kind drawn from `seed` (its own fixed seed unless one is given); null for a kind that is not one of these
export function renderFloorSurface(kind, seed) {
  if (!Object.hasOwn(FLOOR_SURFACES, kind)) return null
  const surface = FLOOR_SURFACES[kind]
  return surface.draw(seeded(Number.isFinite(seed) ? seed : surface.seed))
}
