import { between, clamp, fbm, noiseField, noiseLine, pick, seeded, signed, smoothstep, stamp, strokePath, toGreyPixels, toPixels, wanderPath, wrap, wrappedGap } from './surfaceNoise'

// The four worn wall finishes: lap siding, weathered plaster, roughcast and bare concrete (constants/wallFinishes.js). Each is drawn pixel by pixel from
// a seed (utils/surfaceNoise.js), as a picture that repeats with no seam, in greys with a little warmth where a stain needs it. The wall's own colour
// multiplies the picture, so every picture averages out to the same light level (NEUTRAL_LEVEL): the colour a person picks is the colour the wall has
// on average, with the wear on top.
//
// How they are made worn, and not clean: no board, joint or line is quite straight, level or evenly spaced; every board or panel has its own tone;
// edges are soft; marks gather where the weather puts them (damp and dirt near the ground, streaks below a ledge) and not evenly over the wall.
// They are drawn patterns, not photographs.
//
// Pictures are bigger than the old patterns (2 m or more across, 512 to 1024 pixels) so there is no visible grid of repeats on a wall.

// siding: a board shows 15 cm of its face, 16 of them make the 2.4 m picture
export const SIDING_BOARDS = 16
export const SIDING_SIZE = 512

function drawSiding(random) {
  const w = SIDING_SIZE
  const h = SIDING_SIZE
  const boards = SIDING_BOARDS
  const boardHeight = h / boards // 32 pixels
  const phase = boardHeight / 2 // the picture's top edge falls in the middle of a board, not on a shadow line
  const warp = signed(fbm(w, h, 5, 6, 2, random)) // the boards run a little up and down: none is straight
  const fineGrain = signed(noiseField(w, h, 3, 190, random)) // thin lines along the boards
  const waveGrain = signed(fbm(w, h, 2, 40, 2, random))
  const blotch = signed(fbm(w, h, 3, 3, 4, random)) // faded and dirty places over many boards
  const stainShape = signed(fbm(w, h, 2, 1, 3, random))
  const toneOf = Array.from({ length: boards }, () => (random() - 0.5) * 0.12) // each board its own tone
  const stainOf = Array.from({ length: boards }, () => (random() < 0.14 ? 0.07 + random() * 0.07 : 0)) // a few boards stained darker
  // where each board ends and the next one along begins (a board is 1.2 to 2.4 m long here), and the tone of each length of board
  const pieces = Array.from({ length: boards }, () => {
    const count = pick(random, [1, 2, 2, 3])
    const start = random() * w
    const joints = Array.from({ length: count }, (_, i) => wrap(start + (i / count) * w + (random() - 0.5) * (w / count) * 0.6, w)).sort((a, b) => a - b)
    const tones = joints.map(() => (random() - 0.5) * 0.05)
    const at = new Uint8Array(w)
    for (let x = 0; x < w; x++) {
      const passed = joints.filter((j) => j <= x).length
      at[x] = (passed - 1 + count) % count
    }
    return { joints, tones, at }
  })
  // a few knots in the boards
  const knotCore = new Float32Array(w * h)
  const knotRing = new Float32Array(w * h)
  for (let n = 0; n < 6; n++) {
    const board = Math.floor(random() * boards)
    const x = random() * w
    const y = board * boardHeight - phase + 10 + random() * 14
    const rx = between(random, 3.5, 7)
    const ry = between(random, 2, 3.2)
    stamp(knotCore, w, h, x, y, rx, ry, 1, true)
    stamp(knotRing, w, h, x, y, rx * 1.7, ry * 1.9, 1, true)
  }

  const level = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const shifted = wrap(y + phase + warp[i] * 0.9, h)
      const k = Math.min(boards - 1, Math.floor(shifted / boardHeight))
      const t = shifted - k * boardHeight // 0 at the top of the board, where it tucks under the one above
      const piece = pieces[k]
      const arc = piece.at[x]
      let value = 0.9 + toneOf[k] + piece.tones[arc]
      value += blotch[i] * 0.016 + fineGrain[i] * 0.018 + waveGrain[i] * 0.014 + (random() - 0.5) * 0.016
      if (stainOf[k] > 0) value -= stainOf[k] * (0.6 + 0.4 * clamp(stainShape[i] * 0.5 + 0.5, 0, 1)) * (1 + fineGrain[i] * 0.15)
      // the shadow the board above throws on this one, and the lit lower edge of that board just above it
      if (t < 6) value -= (1 - t / 6) ** 2 * 0.32
      else if (t < 14) value -= (1 - (t - 6) / 8) * 0.018
      if (t > boardHeight - 3) value += (0.045 * (t - (boardHeight - 3))) / 3
      value += 0.02 * (t / boardHeight)
      // the ends of boards
      let nearest = w
      for (let j = 0; j < piece.joints.length; j++) nearest = Math.min(nearest, Math.abs(wrappedGap(x, piece.joints[j], w)))
      if (nearest < 5) value -= 0.2 * Math.exp(-((nearest / 1.1) ** 2)) * smoothstep(5, 14, t)
      value -= knotCore[i] * 0.13 + knotRing[i] * 0.05
      level[i] = value
    }
  }
  return toGreyPixels(w, h, level)
}

// weathered plaster: a picture 4.8 m across and 4.8 m tall (each pixel about 4.7 mm), though a wall is 3 m at most: the ground is at the bottom edge and
// the picture's damp and dirt fade out going up and come back at the top edge, so the damp line is continuous across where the picture repeats, and
// what a wall shows is its lower 62%. It is wide so that its flaked patches and cracks do not come round again every couple of metres.
export const WEATHERED_WIDTH = 1024
export const WEATHERED_HEIGHT = 1024
export const WEATHERED_METRES = [4.8, 4.8]

function drawWeathered(random) {
  const w = WEATHERED_WIDTH
  const h = WEATHERED_HEIGHT
  const tall = WEATHERED_METRES[1]
  const rowUp = (y) => ((h - 1 - y + 0.5) / h) * tall // how far above the ground a row is, in metres
  const yAt = (up) => h - 1 - (up / tall) * h
  const k = w / 512 // (the counts of places below are for a picture 512 wide, and grow with it)
  const fade = signed(fbm(w, h, 2 * k, 4, 3, random)) // paint faded by the sun, unevenly
  const mottle = signed(fbm(w, h, 10 * k, 20, 4, random))
  const grain = signed(noiseField(w, h, 128 * k, 256, random))
  const rain = signed(noiseField(w, h, 44 * k, 3, random)) // faint vertical washing
  const ragged = signed(fbm(w, h, 14 * k, 28, 3, random))
  const mildew = signed(fbm(w, h, 8 * k, 12, 4, random))
  const tideA = noiseLine(w, 4 * k, random)
  const tideB = noiseLine(w, 36 * k, random)
  const tide = Float32Array.from(tideA, (a, x) => 0.28 + 0.55 * a + 0.05 * tideB[x]) // how high the damp climbs, in metres, at each place along the wall

  // dirt splashed up from the ground
  const splash = new Float32Array(w * h)
  for (let n = 0; n < 1100 * k; n++) {
    const up = -Math.log(1 - random()) * 0.13
    if (up > 0.7) continue
    stamp(splash, w, h, random() * w, yAt(up), between(random, 0.8, 1.9), between(random, 0.8, 1.9), between(random, 0.06, 0.15))
  }
  // streaks running down from ledges and sills
  const drips = new Float32Array(w * h)
  for (let n = 0; n < 9 * k; n++) {
    const x = random() * w
    const y = yAt(between(random, 1.4, 2.9))
    const path = wanderPath(random, x, y, Math.PI / 2, (between(random, 0.45, 1.5) / tall) * h, { step: 1.5, turn: 0.1 })
    strokePath(drips, w, h, path, between(random, 4, 8), between(random, 0.4, 0.9), { taper: 0.7 })
    stamp(drips, w, h, x, y, 11, 6, 0.7, true)
  }
  // hairline cracks, some branching
  const cracks = new Float32Array(w * h)
  for (let n = 0; n < 6 * k; n++) {
    const x = random() * w
    const y = yAt(between(random, 0.5, 2.7))
    const angle = Math.PI / 2 + (random() - 0.5) * 1.7
    const length = between(random, 60, 200)
    const path = wanderPath(random, x, y, angle, length, { step: 1.2, turn: 0.35 })
    strokePath(cracks, w, h, path, 1.3, 1, { taper: 0.5 })
    for (let b = 0; b < 1 + Math.floor(random() * 2); b++) {
      const [bx, by] = path[Math.floor(random() * path.length * 0.7)]
      const branch = wanderPath(random, bx, by, angle + (random() < 0.5 ? -1 : 1) * between(random, 0.5, 0.9), length * 0.4, { step: 1.2, turn: 0.6 })
      strokePath(cracks, w, h, branch, 1, 0.8, { taper: 0.7 })
    }
  }
  // patches where the paint has flaked off to the older, darker layer underneath: mostly low down, where the damp is
  const flaked = new Float32Array(w * h)
  const curl = new Float32Array(w * h)
  const edge = signed(fbm(w, h, 40 * k, 80, 2, random))
  for (let n = 0; n < 7 * k; n++) {
    const cx = Math.round(random() * w)
    const cy = Math.round(yAt(clamp(0.15 - Math.log(1 - random()) * 0.8, 0.1, 2.9)))
    const r = between(random, 8, 28)
    const [ox, oy] = [Math.floor(random() * w), Math.floor(random() * h)]
    const reach = Math.ceil(r * 1.7)
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const value = 1 - Math.hypot(dx, dy) / r + 0.32 * edge[wrap(cy + dy + oy, h) * w + wrap(cx + dx + ox, w)]
        const at = wrap(cy + dy, h) * w + wrap(cx + dx, w)
        if (value > 0) flaked[at] = Math.max(flaked[at], smoothstep(0, 0.12, value))
        else if (value > -0.14) curl[at] = Math.max(curl[at], smoothstep(-0.14, -0.04, value) * (1 - smoothstep(-0.04, 0, value)))
      }
    }
  }

  const red = new Float32Array(w * h)
  const green = new Float32Array(w * h)
  const blue = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    const up = rowUp(y)
    const ground = Math.min(up, tall - up) // how far from the ground, going either way round the picture
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      let value = 0.9 + fade[i] * 0.024 + mottle[i] * 0.017 + grain[i] * 0.012 + (random() - 0.5) * 0.012 + rain[i] * 0.01
      let [r, g, b] = [1, 1, 1]
      // damp climbing the wall, with a faint salty edge where it stops
      const e = tide[x] - ground + 0.045 * ragged[i]
      const damp = smoothstep(-0.02, 0.025, e) * (0.45 + 0.55 * smoothstep(0, 0.45, e)) * (0.8 + 0.12 * mottle[i])
      value -= 0.2 * damp
      value -= 0.05 * Math.exp(-((e / 0.02) ** 2)) // the tide mark is darkest at its edge
      g -= 0.02 * damp
      b -= 0.07 * damp
      value += 0.05 * Math.exp(-(((e + 0.04) / 0.014) ** 2))
      // dirt along the foot of the wall
      const dirt = smoothstep(0.3 + 0.05 * ragged[i], 0, ground)
      value -= 0.09 * dirt + splash[i]
      r -= 0.03 * dirt
      g -= 0.05 * dirt
      b -= 0.1 * dirt
      // streaks from above, mildew where it is shaded
      value -= 0.13 * drips[i]
      g -= 0.015 * drips[i]
      b -= 0.04 * drips[i]
      const mould = smoothstep(1.5, 2.7, mildew[i]) * smoothstep(0.5, 1.8, up)
      value -= 0.045 * mould
      r -= 0.035 * mould
      b -= 0.035 * mould
      // hairline cracks, and the flaked patches with a lifted rim
      value -= 0.45 * cracks[i]
      value += 0.05 * curl[i] * (1 - flaked[i])
      value -= 0.14 * flaked[i] * (0.9 + 0.08 * mottle[i])
      g -= 0.025 * flaked[i]
      b -= 0.055 * flaked[i]
      red[i] = value * r
      green[i] = value * g
      blue[i] = value * b
    }
  }
  return toPixels(w, h, red, green, blue)
}

// roughcast: a fine rough stipple of tiny stones in the render, lit from the top left, with soft blotches of tone over it and no pattern
export const ROUGHCAST_SIZE = 512

function drawRoughcast(random) {
  const w = ROUGHCAST_SIZE
  const h = ROUGHCAST_SIZE
  const relief = new Float32Array(w * h)
  const fine = noiseField(w, h, 150, 150, random)
  const middle = noiseField(w, h, 90, 90, random)
  const coarse = noiseField(w, h, 44, 44, random)
  for (let i = 0; i < relief.length; i++) relief[i] = fine[i] * 0.5 + middle[i] * 0.3 + coarse[i] * 0.2
  signed(relief)
  for (let i = 0; i < relief.length; i++) relief[i] *= 0.45
  // little stones thrown on with the render
  const stones = new Float32Array(w * h)
  for (let n = 0; n < 2600; n++) {
    const r = between(random, 1.3, 3.2)
    stamp(stones, w, h, random() * w, random() * h, r, r, between(random, 0.5, 1), true)
  }
  for (let i = 0; i < relief.length; i++) relief[i] += stones[i] * 1.2
  const shade = new Float32Array(w * h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) shade[y * w + x] = relief[wrap(y + 1, h) * w + wrap(x + 1, w)] - relief[wrap(y - 1, h) * w + wrap(x - 1, w)]
  signed(shade)
  const reliefSigned = signed(Float32Array.from(relief))
  const blotch = signed(fbm(w, h, 4, 4, 4, random))
  const patchy = signed(fbm(w, h, 16, 16, 3, random))
  const pits = new Float32Array(w * h)
  for (let n = 0; n < 380; n++) {
    const r = between(random, 0.9, 1.9)
    stamp(pits, w, h, random() * w, random() * h, r, r, between(random, 0.08, 0.17))
  }
  const grit = new Float32Array(w * h)
  for (let n = 0; n < 700; n++) {
    const r = between(random, 0.8, 1.5)
    stamp(grit, w, h, random() * w, random() * h, r, r, between(random, 0.03, 0.07))
  }
  const level = new Float32Array(w * h)
  for (let i = 0; i < level.length; i++) {
    level[i] = 0.9 + reliefSigned[i] * 0.032 + shade[i] * 0.034 + blotch[i] * 0.018 + patchy[i] * 0.02 - pits[i] + grit[i] + (random() - 0.5) * 0.02
  }
  return toGreyPixels(w, h, level)
}

// cast concrete: panels of formwork 1.2 m square, board marks, tie holes in a loose grid, small air holes, speckle and soft rain staining
export const CONCRETE_SIZE = 512

function drawConcrete(random) {
  const w = CONCRETE_SIZE
  const h = CONCRETE_SIZE
  const boardHeight = 32 // formwork boards 15 cm wide
  // the joints between panels: wander a little along their length, and are not where the picture's edge is
  const wanderY = [noiseLine(h, 6, random), noiseLine(h, 7, random)]
  const wanderX = [noiseLine(w, 6, random), noiseLine(w, 7, random)]
  const jointX = (y) => [128 + 2 + 2.4 * (wanderY[0][y] - 0.5) * 2, 384 - 3 + 2.4 * (wanderY[1][y] - 0.5) * 2]
  const jointY = (x) => [128 - 1 + 2.4 * (wanderX[0][x] - 0.5) * 2, 384 + 2 + 2.4 * (wanderX[1][x] - 0.5) * 2]
  const panelTone = [
    [(random() - 0.5) * 0.08, (random() - 0.5) * 0.08],
    [(random() - 0.5) * 0.06, (random() - 0.5) * 0.06],
  ]
  const panelPhase = [
    [random() * boardHeight, random() * boardHeight],
    [random() * boardHeight, random() * boardHeight],
  ]
  const boardTone = Array.from({ length: 2 }, () => Array.from({ length: 2 }, () => Array.from({ length: 10 }, () => (random() - 0.5) * 0.024)))
  const grainAcross = signed(noiseField(w, h, 2, 230, random))
  const grainWave = signed(fbm(w, h, 3, 50, 2, random))
  const blotch = signed(fbm(w, h, 3, 3, 4, random))
  const rain = signed(noiseField(w, h, 64, 2, random))
  const gaps = signed(fbm(w, h, 6, 6, 2, random)) // where a joint shows and where it does not

  const holes = new Float32Array(w * h)
  const rims = new Float32Array(w * h)
  const plugs = new Float32Array(w * h)
  const runs = new Float32Array(w * h)
  for (const gx of [64, 192, 320, 448]) {
    for (const gy of [64, 192, 320, 448]) {
      const x = gx + (random() - 0.5) * 9
      const y = gy + (random() - 0.5) * 9
      if (random() < 0.3) {
        stamp(plugs, w, h, x, y, 4.2, 4.2, 1, true) // a hole filled in, a different grey
        stamp(rims, w, h, x, y, 5.2, 5.2, 0.6, true)
      } else {
        stamp(holes, w, h, x, y, 3.4, 3.4, 1, true)
        stamp(rims, w, h, x, y, 4.6, 4.6, 0.7, true)
      }
      const path = wanderPath(random, x, y + 3, Math.PI / 2, between(random, 40, 110), { step: 1.5, turn: 0.12 })
      strokePath(runs, w, h, path, between(random, 1.8, 3), between(random, 0.5, 1), { taper: 0.9 })
    }
  }
  const airHoles = new Float32Array(w * h)
  for (let n = 0; n < 560; n++) {
    const r = between(random, 0.7, 1.7)
    stamp(airHoles, w, h, random() * w, random() * h, r, r, between(random, 0.12, 0.3))
  }
  const flecks = new Float32Array(w * h)
  for (let n = 0; n < 320; n++) {
    const r = between(random, 0.8, 1.5)
    stamp(flecks, w, h, random() * w, random() * h, r, r, between(random, 0.03, 0.06))
  }

  const level = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    const [xa, xb] = jointX(y)
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const [ya, yb] = jointY(x)
      const col = x >= xa && x < xb ? 0 : 1
      const row = y >= ya && y < yb ? 0 : 1
      const top = row === 0 ? ya : yb
      const into = wrap(y - top + panelPhase[row][col], h) // how far down this panel, for the board lines
      const board = Math.floor(into / boardHeight)
      let value = 0.9 + panelTone[row][col] + boardTone[row][col][Math.min(9, board)]
      value += blotch[i] * 0.03 + grainAcross[i] * 0.014 + grainWave[i] * 0.01 + (random() - 0.5) * 0.024 - 0.016 * Math.max(0, rain[i] - 0.3)
      const seam = Math.min(into % boardHeight, boardHeight - (into % boardHeight)) // faint line where two boards of the formwork met
      value -= 0.035 * Math.exp(-((seam / 0.9) ** 2))
      const dx = Math.min(Math.abs(wrappedGap(x, xa, w)), Math.abs(wrappedGap(x, xb, w)))
      const dy = Math.min(Math.abs(wrappedGap(y, ya, h)), Math.abs(wrappedGap(y, yb, h)))
      const showing = 0.65 + 0.35 * smoothstep(-1, 0.6, gaps[i])
      value -= showing * (0.09 * Math.exp(-((dx / 1.3) ** 2)) + 0.09 * Math.exp(-((dy / 1.3) ** 2)))
      value += 0.025 * (Math.exp(-(((dx - 2.6) / 1.1) ** 2)) + Math.exp(-(((dy - 2.6) / 1.1) ** 2)))
      value -= holes[i] * 0.5 + rims[i] * 0.07 + runs[i] * 0.06 + airHoles[i] - flecks[i]
      value += plugs[i] * 0.045
      level[i] = value
    }
  }
  return toGreyPixels(w, h, level)
}

// what each pattern is: how big its picture is, and how to draw it from a random generator
export const WALL_SURFACES = {
  siding: { width: SIDING_SIZE, height: SIDING_SIZE, seed: 4711, draw: drawSiding },
  weathered: { width: WEATHERED_WIDTH, height: WEATHERED_HEIGHT, seed: 2217, draw: drawWeathered },
  roughcast: { width: ROUGHCAST_SIZE, height: ROUGHCAST_SIZE, seed: 8123, draw: drawRoughcast },
  concrete: { width: CONCRETE_SIZE, height: CONCRETE_SIZE, seed: 3301, draw: drawConcrete },
}

// the pixels ({ width, height, data: RGBA bytes }) of a pattern drawn from `seed` (its own fixed seed unless one is given); null for a pattern that is not one of these
export function renderWallSurface(pattern, seed) {
  if (!Object.hasOwn(WALL_SURFACES, pattern)) return null
  const surface = WALL_SURFACES[pattern]
  return surface.draw(seeded(Number.isFinite(seed) ? seed : surface.seed))
}
