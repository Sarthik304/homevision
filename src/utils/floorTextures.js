import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import { seeded } from './surfaceNoise'
import { FLOOR_SURFACES, renderFloorSurface } from './floorSurfaces'

// Floor patterns drawn once on a small canvas, in light greys: the room's floor colour multiplies them,
// so one pattern serves every colour. The older ones each cover exactly one metre square and tile seamlessly, so a
// room just repeats one as many times as it is metres wide and deep. The newer ones (concrete, flagstone, gravel and
// lawn: utils/floorSurfaces.js) are drawn pixel by pixel, in a little colour, and cover 2 to 3 metres before they repeat
// (floorTileMetres), so a joint grid of 1.5 m fits and no repeat shows.
const SIZE = 512

// a small deterministic random generator, so a floor looks the same every time it is drawn
export { seeded }

// how many metres across and down one picture of a kind covers
export const floorTileMetres = (kind) => (Object.hasOwn(FLOOR_SURFACES, kind) ? FLOOR_SURFACES[kind].metres : 1)

// the seed a kind is drawn from unless another is given: fixed, so every person sees the same floor
export const defaultFloorSeed = (kind) => (Object.hasOwn(FLOOR_SURFACES, kind) ? FLOOR_SURFACES[kind].seed : kind.length * 9973 + kind.charCodeAt(0))

// puts drawn pixels ({ width, height, data }) on a canvas context; false when the context cannot take them (no canvas to draw on)
export function paintPixels(ctx, image) {
  const target = ctx.createImageData?.(image.width, image.height)
  if (!target) return false
  target.data.set(image.data)
  ctx.putImageData(target, 0, 0)
  return true
}

export const grey = (level) => {
  const v = Math.round(Math.max(0, Math.min(1, level)) * 255)
  return `rgb(${v},${v},${v})`
}

// every value in the pattern, so the drawing can be checked without a canvas
export const WOOD_ROWS = 8 // planks 12.5 cm wide
export const TILES_PER_SIDE = 2 // 50 cm tiles
export const SLABS_PER_SIDE = 2 // 50 cm slabs of stone: marble, granite, kota

// What each stone slab is made of, by kind: its base grey (the room's colour multiplies it) and what is drawn on it. Everything is kept inside the
// slab, so the square still repeats seamlessly. `veins`: wandering lines (marble); `speckle`: little flecks, dark and light (granite, kota);
// `strata`: faint level lines (kota is a layered limestone)
const STONE = {
  marble: { base: [0.93, 1], veins: [3, 5], speckle: [0, 0], strata: 0 },
  granite: { base: [0.8, 0.9], veins: [0, 0], speckle: [1500, 0.55], strata: 0 },
  kota: { base: [0.82, 0.92], veins: [0, 0], speckle: [500, 0.12], strata: 5 },
}

function drawStone(ctx, kind, random) {
  const { base, veins, speckle, strata } = STONE[kind]
  const slab = SIZE / SLABS_PER_SIDE
  ctx.fillStyle = grey(0.6) // the joints between slabs
  ctx.fillRect(0, 0, SIZE, SIZE)
  for (let i = 0; i < SLABS_PER_SIDE; i++) {
    for (let j = 0; j < SLABS_PER_SIDE; j++) {
      const x0 = i * slab + 2
      const y0 = j * slab + 2
      const w = slab - 4
      ctx.fillStyle = grey(base[0] + random() * (base[1] - base[0])) // (no two slabs are quite the same shade)
      ctx.fillRect(x0, y0, w, w)
      const within = (x, y) => [Math.min(x0 + w, Math.max(x0, x)), Math.min(y0 + w, Math.max(y0, y))]
      // veins: a line that wanders across the slab, fainter or darker
      const lines = veins[0] + Math.floor(random() * (veins[1] - veins[0] + 1))
      for (let v = 0; v < lines; v++) {
        ctx.strokeStyle = `rgba(60,60,70,${0.08 + random() * 0.16})`
        ctx.lineWidth = 0.6 + random() * 1.8
        ctx.beginPath()
        let [x, y] = within(x0 + random() * w, y0)
        ctx.moveTo(x, y)
        for (let step = 0; step < 7; step++) {
          ;[x, y] = within(x + (random() - 0.5) * w * 0.4, y + (random() * w) / 6)
          ctx.lineTo(x, y)
        }
        ctx.stroke()
      }
      // strata: level lines across the slab
      for (let line = 0; line < strata; line++) {
        const y = y0 + ((line + 0.5) / strata) * w + (random() - 0.5) * 6
        ctx.strokeStyle = 'rgba(0,0,0,0.05)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(x0 + 2, y)
        ctx.lineTo(x0 + w - 2, y)
        ctx.stroke()
      }
      // flecks, dark and light
      for (let n = 0; n < speckle[0]; n++) {
        const dark = random() < 0.6
        ctx.fillStyle = dark ? `rgba(0,0,0,${0.12 + random() * speckle[1] * 0.3})` : `rgba(255,255,255,${0.2 + random() * speckle[1] * 0.4})`
        ctx.fillRect(x0 + random() * (w - 2), y0 + random() * (w - 2), 1 + random() * 1.5, 1 + random() * 1.5)
      }
    }
  }
}

// draws one floor kind on a canvas context; `seed` (optional) draws another version of the same kind, the way a different room could have its own
export function drawFloorPattern(ctx, kind, seed) {
  if (Object.hasOwn(FLOOR_SURFACES, kind)) {
    paintPixels(ctx, renderFloorSurface(kind, seed))
    return
  }
  const random = seeded(Number.isFinite(seed) ? seed : defaultFloorSeed(kind))
  if (kind === 'wood') {
    const rowHeight = SIZE / WOOD_ROWS
    ctx.fillStyle = grey(0.55)
    ctx.fillRect(0, 0, SIZE, SIZE)
    for (let row = 0; row < WOOD_ROWS; row++) {
      const joint = ((row * 0.382) % 1) * SIZE // planks in neighbouring rows break at different places
      ;[
        [joint, SIZE - joint],
        [0, joint],
      ].forEach(([x, width]) => {
        if (width < 1) return
        ctx.fillStyle = grey(0.82 + random() * 0.18)
        ctx.fillRect(x + 1.5, row * rowHeight + 1.5, width - 3, rowHeight - 3)
        // faint grain along the plank
        ctx.strokeStyle = 'rgba(0,0,0,0.07)'
        ctx.lineWidth = 1
        for (let g = 0; g < 5; g++) {
          const y = row * rowHeight + 6 + random() * (rowHeight - 12)
          ctx.beginPath()
          ctx.moveTo(x + 3, y)
          ctx.bezierCurveTo(x + width * 0.3, y + (random() - 0.5) * 4, x + width * 0.6, y + (random() - 0.5) * 4, x + width - 3, y)
          ctx.stroke()
        }
      })
    }
  } else if (kind === 'tile') {
    const tile = SIZE / TILES_PER_SIDE
    ctx.fillStyle = grey(0.62) // the grout
    ctx.fillRect(0, 0, SIZE, SIZE)
    for (let i = 0; i < TILES_PER_SIDE; i++) {
      for (let j = 0; j < TILES_PER_SIDE; j++) {
        ctx.fillStyle = grey(0.9 + random() * 0.1)
        ctx.fillRect(i * tile + 2.5, j * tile + 2.5, tile - 5, tile - 5)
      }
    }
  } else if (STONE[kind]) {
    drawStone(ctx, kind, random)
  } else if (kind === 'carpet') {
    ctx.fillStyle = grey(0.88)
    ctx.fillRect(0, 0, SIZE, SIZE)
    for (let i = 0; i < 9000; i++) {
      ctx.fillStyle = random() < 0.5 ? 'rgba(0,0,0,0.09)' : 'rgba(255,255,255,0.18)'
      ctx.fillRect(random() * SIZE, random() * SIZE, 1 + random(), 1 + random())
    }
  }
}

// ONE drawing for each kind and seed, shared by every room that has it (a texture only points at it). The few most recent are kept.
const MOST_KEPT = 24
const canvases = new Map()
function patternCanvas(kind, seed) {
  const id = `${kind}:${Number.isFinite(seed) ? seed : defaultFloorSeed(kind)}`
  if (canvases.has(id)) return canvases.get(id)
  const canvas = document.createElement('canvas')
  canvas.width = FLOOR_SURFACES[kind]?.width ?? SIZE
  canvas.height = FLOOR_SURFACES[kind]?.height ?? SIZE
  drawFloorPattern(canvas.getContext('2d'), kind, seed)
  canvases.set(id, canvas)
  if (canvases.size > MOST_KEPT) canvases.delete(canvases.keys().next().value)
  return canvas
}

// a texture of `kind` laid over a floor `metresAcross` x `metresDown` metres (null for a plain floor): it repeats once for every
// floorTileMetres(kind) metres, 1 for the older kinds and 2 to 3 for the newer. The floor's texture coordinates are in metres, or run 0 to 1 over
// the room (then the metres across the room are passed). `seed` (optional) draws another version of the kind. Each room gets its own texture
// object (they differ in repeat) over the one drawing; dispose it when done.
export function createFloorTexture(kind, metresAcross, metresDown, { seed } = {}) {
  if (!kind || kind === 'plain') return null
  const texture = new CanvasTexture(patternCanvas(kind, seed))
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  const metres = floorTileMetres(kind)
  texture.repeat.set(metresAcross / metres, metresDown / metres)
  return texture
}

// A small picture of a floor finish, for choosing one: its whole picture (1 m square for the older kinds, 2 to 3 m for the newer) tinted by `hex` the way the room's floor is tinted
// (the colour multiplies the pattern). Drawn on `canvas`; false when the browser gives no canvas to draw on (the caller then shows the colour alone).
export function drawFloorPreview(canvas, kind, hex) {
  const ctx = canvas.getContext?.('2d')
  if (!ctx) return false
  const { width, height } = canvas
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = hex
  ctx.fillRect(0, 0, width, height)
  if (kind && kind !== 'plain') {
    ctx.globalCompositeOperation = 'multiply'
    ctx.imageSmoothingQuality = 'high' // (a big picture shown small)
    ctx.drawImage(patternCanvas(kind), 0, 0, width, height)
    ctx.globalCompositeOperation = 'source-over'
  }
  return true
}
