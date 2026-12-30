import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import { grey, paintPixels, seeded } from './floorTextures'
import { WALL_SURFACES, renderWallSurface } from './wallSurfaces'
import { wallFinishOf } from '../constants/wallFinishes'

// Wall finish patterns, drawn once on a small canvas in light greys, the way the floor patterns are (utils/floorTextures.js): the wall's colour
// multiplies them, so one picture serves every colour. Each is one square of SIZE pixels that repeats seamlessly, and covers a real size on the
// wall (`tile` in constants/wallFinishes.js: the counts below times the size of one brick, tile or board give it), which the 3D walls' texture
// coordinates are worked out from (utils/wallUV.js). They are drawn patterns, not photographs.
// The four worn finishes (lap siding, weathered plaster, roughcast, bare concrete: utils/wallSurfaces.js) are drawn pixel by pixel instead, on bigger
// pictures of their own size (`wallPatternSize`), and cover 2 m or more before they repeat.
const SIZE = 256

export const BRICK_COURSES = 6 // courses up the picture: 7.5 cm each, so 45 cm
export const BRICKS_ACROSS = 2 // bricks in a course: 22.5 cm each
export const TILES_ACROSS = 2 // small tiles each way: 20 cm each, so 40 cm
export const PANELS_ACROSS = 6 // boards of wood panelling: 10 cm each, so 60 cm
export const STONE_COURSES = [70, 58, 74, 54] // the height of each course of stone cladding, in pixels of the 60 cm picture: 16 / 14 / 17 / 13 cm

// the same wide strip of picture is drawn again a picture's width to either side when it is near an edge, so what is drawn across an edge comes
// out the other side and the square repeats with no seam
function wrapped(x, y, reach, draw) {
  const xs = [x, ...(x < reach ? [x + SIZE] : []), ...(x > SIZE - reach ? [x - SIZE] : [])]
  const ys = [y, ...(y < reach ? [y + SIZE] : []), ...(y > SIZE - reach ? [y - SIZE] : [])]
  xs.forEach((px) => ys.forEach((py) => draw(px, py)))
}

function flecks(ctx, random, count, [x0, y0, w, h], strength = 1) {
  for (let n = 0; n < count; n++) {
    ctx.fillStyle = random() < 0.6 ? `rgba(0,0,0,${0.06 + random() * 0.1 * strength})` : `rgba(255,255,255,${0.12 + random() * 0.2 * strength})`
    ctx.fillRect(x0 + random() * w, y0 + random() * h, 1 + random() * 1.5, 1 + random() * 1.5)
  }
}

function drawBrick(ctx, random) {
  const height = SIZE / BRICK_COURSES
  const width = SIZE / BRICKS_ACROSS
  ctx.fillStyle = grey(0.58) // the mortar
  ctx.fillRect(0, 0, SIZE, SIZE)
  // (the bricks of a course repeat across the picture, so the same few shades are used again where it repeats)
  const shades = Array.from({ length: BRICK_COURSES }, () => Array.from({ length: BRICKS_ACROSS }, () => 0.8 + random() * 0.2))
  for (let course = 0; course < BRICK_COURSES; course++) {
    const shift = (course % 2) * (width / 2) // each course is laid half a brick along from the one below
    for (let i = -1; i <= BRICKS_ACROSS; i++) {
      ctx.fillStyle = grey(shades[course][((i % BRICKS_ACROSS) + BRICKS_ACROSS) % BRICKS_ACROSS])
      ctx.fillRect(shift + i * width + 1.5, course * height + 1.5, width - 3, height - 3)
    }
  }
  flecks(ctx, random, 900, [0, 0, SIZE, SIZE])
}

// how wide each stone of a course is, in pixels, adding up to the whole picture's width
function stoneWidths(random) {
  const widths = []
  let left = SIZE
  while (left > 0) {
    let width = 54 + Math.floor(random() * 70)
    if (left - width < 54) width = left
    widths.push(width)
    left -= width
  }
  return widths
}

function drawStone(ctx, random) {
  ctx.fillStyle = grey(0.5) // the joints
  ctx.fillRect(0, 0, SIZE, SIZE)
  let top = 0
  STONE_COURSES.forEach((height) => {
    let left = 0
    stoneWidths(random).forEach((width) => {
      const [x, y, w, h] = [left + 2, top + 2, width - 4, height - 4]
      ctx.fillStyle = grey(0.72 + random() * 0.24) // (no two stones are quite the same shade)
      ctx.fillRect(x, y, w, h)
      ctx.fillStyle = 'rgba(255,255,255,0.3)' // a lit edge on top and a shaded one underneath, so each stone stands out
      ctx.fillRect(x, y, w, 2)
      ctx.fillStyle = 'rgba(0,0,0,0.22)'
      ctx.fillRect(x, y + h - 3, w, 3)
      flecks(ctx, random, Math.round((w * h) / 90), [x, y, w, h])
      left += width
    })
    top += height
  })
}

function drawPanel(ctx, random) {
  const board = SIZE / PANELS_ACROSS
  ctx.fillStyle = grey(0.5) // the grooves between boards
  ctx.fillRect(0, 0, SIZE, SIZE)
  for (let i = 0; i < PANELS_ACROSS; i++) {
    const x = i * board
    ctx.fillStyle = grey(0.8 + random() * 0.2)
    ctx.fillRect(x + 1, 0, board - 2, SIZE)
    ctx.fillStyle = 'rgba(255,255,255,0.25)'
    ctx.fillRect(x + 1, 0, 1, SIZE)
    // grain along the board: each line leaves the top and comes back to the same place at the bottom, so the boards carry on where the picture repeats
    for (let g = 0; g < 7; g++) {
      const gx = x + 4 + random() * (board - 8)
      ctx.strokeStyle = `rgba(0,0,0,${0.06 + random() * 0.08})`
      ctx.lineWidth = 0.6 + random()
      ctx.beginPath()
      ctx.moveTo(gx, 0)
      ctx.bezierCurveTo(gx + (random() - 0.5) * 7, SIZE * 0.33, gx + (random() - 0.5) * 7, SIZE * 0.66, gx, SIZE)
      ctx.stroke()
    }
    if (random() < 0.6) {
      const kx = x + board / 2 + (random() - 0.5) * 8
      const ky = 24 + random() * (SIZE - 48)
      ctx.fillStyle = 'rgba(0,0,0,0.09)'
      ctx.strokeStyle = 'rgba(0,0,0,0.2)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.ellipse(kx, ky, 3, 6, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
  }
}

function drawTiles(ctx, random) {
  const tile = SIZE / TILES_ACROSS
  ctx.fillStyle = grey(0.6) // the grout
  ctx.fillRect(0, 0, SIZE, SIZE)
  for (let i = 0; i < TILES_ACROSS; i++) {
    for (let j = 0; j < TILES_ACROSS; j++) {
      const [x, y] = [i * tile + 2, j * tile + 2]
      ctx.fillStyle = grey(0.92 + random() * 0.08)
      ctx.fillRect(x, y, tile - 4, tile - 4)
      ctx.fillStyle = 'rgba(255,255,255,0.35)' // glaze catching the light along two edges
      ctx.fillRect(x, y, tile - 4, 2)
      ctx.fillRect(x, y, 2, tile - 4)
    }
  }
}

function drawPlaster(ctx, random) {
  ctx.fillStyle = grey(0.92)
  ctx.fillRect(0, 0, SIZE, SIZE)
  const soft = (rgb, alpha, x, y, radius) =>
    wrapped(x, y, radius, (px, py) => {
      const fade = ctx.createRadialGradient(px, py, 0, px, py, radius)
      fade.addColorStop(0, `rgba(${rgb},${alpha})`)
      fade.addColorStop(1, `rgba(${rgb},0)`)
      ctx.fillStyle = fade
      ctx.fillRect(px - radius, py - radius, radius * 2, radius * 2)
    })
  for (let n = 0; n < 260; n++) soft(random() < 0.5 ? '0,0,0' : '255,255,255', 0.05 + random() * 0.08, random() * SIZE, random() * SIZE, 8 + random() * 22)
  // trowel sweeps: short curved strokes, a shade darker with a lighter one beside it
  for (let n = 0; n < 34; n++) {
    const [x, y, radius, from, sweep, thickness] = [random() * SIZE, random() * SIZE, 14 + random() * 30, random() * Math.PI * 2, 1.2 + random(), 4 + random() * 4]
    wrapped(x, y, radius + 6, (px, py) => {
      ctx.lineWidth = thickness
      ctx.strokeStyle = 'rgba(0,0,0,0.035)'
      ctx.beginPath()
      ctx.arc(px, py, radius, from, from + sweep)
      ctx.stroke()
      ctx.strokeStyle = 'rgba(255,255,255,0.08)'
      ctx.beginPath()
      ctx.arc(px + 2, py + 2, radius, from, from + sweep)
      ctx.stroke()
    })
  }
  flecks(ctx, random, 1600, [0, 0, SIZE, SIZE], 0.7)
}

const PATTERNS = { brick: drawBrick, stone: drawStone, panel: drawPanel, tiles: drawTiles, plaster: drawPlaster }

// every pattern the walls can have, by the name a finish gives it
export const WALL_PATTERNS = [...Object.keys(PATTERNS), ...Object.keys(WALL_SURFACES)]

// the seed a pattern is drawn from unless another is given: fixed, so every person sees the same wall
export const defaultWallSeed = (pattern) => (Object.hasOwn(WALL_SURFACES, pattern) ? WALL_SURFACES[pattern].seed : pattern.length * 7919 + pattern.charCodeAt(0))

// draws one of the patterns on a canvas context (SIZE x SIZE, or `wallPatternSize(pattern)` for the worn finishes); false for a name that is not one.
// `seed` (optional) draws another version of the same pattern, the way a different room could have its own.
export function drawWallPattern(ctx, pattern, seed) {
  if (Object.hasOwn(WALL_SURFACES, pattern)) {
    paintPixels(ctx, renderWallSurface(pattern, seed))
    return true
  }
  const draw = Object.hasOwn(PATTERNS, pattern) ? PATTERNS[pattern] : null
  if (!draw) return false
  draw(ctx, seeded(Number.isFinite(seed) ? seed : defaultWallSeed(pattern)))
  return true
}

export const WALL_PATTERN_SIZE = SIZE

// the width and height in pixels of a pattern's picture
export const wallPatternSize = (pattern) => (Object.hasOwn(WALL_SURFACES, pattern) ? [WALL_SURFACES[pattern].width, WALL_SURFACES[pattern].height] : [SIZE, SIZE])

// ONE drawing for each pattern and seed, shared by every wall and picture that uses it. The few most recent are kept.
const MOST_KEPT = 24
const canvases = new Map()
function patternCanvas(pattern, seed) {
  const id = `${pattern}:${Number.isFinite(seed) ? seed : defaultWallSeed(pattern)}`
  if (!canvases.has(id)) {
    const canvas = document.createElement('canvas')
    ;[canvas.width, canvas.height] = wallPatternSize(pattern)
    const ctx = canvas.getContext('2d')
    if (!ctx || !drawWallPattern(ctx, pattern, seed)) return null
    canvases.set(id, canvas)
    if (canvases.size > MOST_KEPT) canvases.delete(canvases.keys().next().value)
  }
  return canvases.get(id)
}

// ONE texture for each finish, shared by every wall that has it (never one per wall or per room): it repeats once per picture, because the
// walls' texture coordinates are already in pictures (see wallUV.js). `holders` counts the walls using it; when the last lets go the picture is
// taken off the graphics card (the texture itself is kept, and goes back on if a wall wants it again).
const shared = new Map() // finish key (with `:seed` after it when another seed than the finish's own is asked for) -> { texture, holders }
const sharedKey = (key, seed) => (Number.isFinite(seed) ? `${key}:${seed}` : key)

function makeTexture(key, seed) {
  const finish = wallFinishOf(key)
  const canvas = finish ? patternCanvas(finish.pattern, seed) : null
  if (!canvas) return null
  const texture = new CanvasTexture(canvas)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4 // (the walls are mostly seen from the side, but this is a small picture on a small screen: a modest value is plenty)
  return texture
}

// the shared texture for a finish key (made on first use); null for plain paint, a key we do not have, or a browser with no canvas. `seed`
// (optional) is another version of the same finish; each seed has its own shared texture.
export function sharedWallTexture(key, seed) {
  if (!key || !wallFinishOf(key)) return null
  const id = sharedKey(key, seed)
  if (!shared.has(id)) {
    const texture = makeTexture(key, seed)
    if (!texture) return null
    shared.set(id, { texture, holders: 0 })
  }
  return shared.get(id).texture
}

// a wall starts using a finish's texture; returns what it calls when it stops
export function holdWallTexture(key, seed) {
  const entry = shared.get(sharedKey(key, seed))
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

// how many walls are using each finish's texture right now (for testing)
export const wallTextureHolders = () => Object.fromEntries([...shared].map(([key, entry]) => [key, entry.holders]))

// A small picture of a finish, for choosing one: a patch of wall with the finish's pattern, laid out at the real size of its bricks, tiles or boards (every
// finish at the same scale, so they can be compared), and tinted by `hex` the way a wall is tinted (the colour multiplies the pattern). Drawn on `canvas`;
// false when the browser gives no canvas to draw on (the caller then shows the colour alone).
export const PREVIEW_PIXELS_PER_METRE = 100
export function drawWallPreview(canvas, key, hex) {
  const ctx = canvas.getContext?.('2d')
  if (!ctx) return false
  const { width, height } = canvas
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = hex
  ctx.fillRect(0, 0, width, height)
  const finish = wallFinishOf(key)
  const pattern = finish ? patternCanvas(finish.pattern) : null
  if (pattern) {
    const [across, up] = finish.tile.map((metres) => metres * PREVIEW_PIXELS_PER_METRE)
    ctx.globalCompositeOperation = 'multiply'
    ctx.imageSmoothingQuality = 'high' // (a big picture shown small)
    // a picture much taller than the patch (a wall's damp and dirt are at its foot) is shown from its bottom edge, which is the foot of the wall
    const top = up > height * 2 ? height - up : 0
    for (let x = 0; x < width; x += across) for (let y = top; y < height; y += up) ctx.drawImage(pattern, x, y, across, up)
    ctx.globalCompositeOperation = 'source-over'
  }
  return true
}
