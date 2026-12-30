import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'

// The pictures drawn over a stair's steps, one for each finish: light greys that the finish's colour multiplies (so the colour stays the
// colour and the picture only breaks it up a little). Each is one metre square and tiles without a seam, so a stair is covered in
// them whatever its size. Each is drawn once on a small canvas and shared by every stair that uses it; it is counted, and freed when the last
// stair that used it lets go of it.
export const STAIR_TEXTURE_SIZE = 256

// a small deterministic random generator, so a finish looks the same every time it is drawn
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

const grey = (level) => {
  const v = Math.round(Math.max(0, Math.min(1, level)) * 255)
  return `rgb(${v},${v},${v})`
}

// what each finish is drawn with, so it can be looked at (and checked) without a canvas
export const TEXTURE_RECIPE = {
  wood: { base: 0.97, grain: 90 }, // fine grain: long thin bands, a little darker
  concrete: { base: 0.96, specks: 1400, pits: 70 }, // fine speckle and tiny pits
  stone: { base: 0.97, blotches: 36, veins: 4 }, // soft mottling and a few veins
  steel: { base: 0.95, streaks: 420 }, // brushed: thin streaks one way
}

// a rectangle drawn at `x`, `y`, and again on the other side of the square if it runs off the edge, so the tile has no seam
function wrapped(ctx, size, x, y, w, h) {
  const xs = x + w > size ? [x, x - size] : x < 0 ? [x, x + size] : [x]
  const ys = y + h > size ? [y, y - size] : y < 0 ? [y, y + size] : [y]
  xs.forEach((px) => ys.forEach((py) => ctx.fillRect(px, py, w, h)))
}

// draws `finish`'s picture on `ctx`, a 2D context of a STAIR_TEXTURE_SIZE square (anything with the usual drawing calls will do)
export function drawStairTexture(ctx, finish, size = STAIR_TEXTURE_SIZE) {
  const recipe = TEXTURE_RECIPE[finish]
  if (!recipe) return
  const random = seeded(finish.length * 7919 + finish.charCodeAt(0))
  ctx.fillStyle = grey(recipe.base)
  ctx.fillRect(0, 0, size, size)

  if (finish === 'wood') {
    // grain runs across the width of a tread: bands the whole way round the tile, some darker, some lighter, now and then a thicker one
    for (let i = 0; i < recipe.grain; i++) {
      const y = random() * size
      const thick = random() < 0.15 ? 2 + random() * 2 : 1 + random()
      ctx.fillStyle = random() < 0.8 ? `rgba(60,35,10,${0.04 + random() * 0.09})` : `rgba(255,240,215,${0.05 + random() * 0.08})`
      wrapped(ctx, size, 0, y, size, thick)
    }
  } else if (finish === 'concrete') {
    for (let i = 0; i < recipe.specks; i++) {
      ctx.fillStyle = random() < 0.65 ? `rgba(0,0,0,${0.05 + random() * 0.14})` : `rgba(255,255,255,${0.08 + random() * 0.15})`
      const s = 1 + random() * 1.4
      wrapped(ctx, size, random() * size, random() * size, s, s)
    }
    for (let i = 0; i < recipe.pits; i++) {
      const x = random() * size
      const y = random() * size
      const s = 1.5 + random() * 2
      ctx.fillStyle = 'rgba(255,255,255,0.14)' // (the lit lip of each pit, a pixel below and to the right)
      wrapped(ctx, size, x + 1, y + 1, s, s)
      ctx.fillStyle = `rgba(0,0,0,${0.22 + random() * 0.2})`
      wrapped(ctx, size, x, y, s, s)
    }
  } else if (finish === 'stone') {
    for (let i = 0; i < recipe.blotches; i++) {
      const w = 20 + random() * 60
      const h = 14 + random() * 40
      ctx.fillStyle = random() < 0.5 ? `rgba(0,0,0,${0.02 + random() * 0.035})` : `rgba(255,255,255,${0.04 + random() * 0.05})`
      wrapped(ctx, size, random() * size, random() * size, w, h)
    }
    // veins: a line that wanders from the top of the tile to the bottom and ends where it began, so it joins up with the next tile
    for (let v = 0; v < recipe.veins; v++) {
      const reach = 10 + random() * 14
      const x0 = reach + random() * (size - 2 * reach)
      const turns = 1 + Math.floor(random() * 2)
      const phase = random() * Math.PI * 2
      ctx.strokeStyle = `rgba(70,70,82,${0.1 + random() * 0.14})`
      ctx.lineWidth = 0.7 + random() * 1.5
      ctx.beginPath()
      for (let step = 0; step <= 40; step++) {
        const t = step / 40
        const x = x0 + reach * Math.sin(phase + t * turns * Math.PI * 2) - reach * Math.sin(phase)
        if (step === 0) ctx.moveTo(x, 0)
        else ctx.lineTo(x, t * size)
      }
      ctx.stroke()
    }
  } else if (finish === 'steel') {
    // brushed: thin lines all one way, each running a good part of the way across
    for (let i = 0; i < recipe.streaks; i++) {
      const y = Math.floor(random() * size)
      const length = 30 + random() * (size - 30)
      ctx.fillStyle = random() < 0.55 ? `rgba(0,0,0,${0.03 + random() * 0.07})` : `rgba(255,255,255,${0.04 + random() * 0.1})`
      wrapped(ctx, size, random() * size, y, length, 1)
    }
  }
}

// ---- shared textures, counted
const textures = new Map() // finish -> { texture, users }

// the picture for `finish` (the same one every time, however many ask), or null for a finish that has none or when there is no canvas to draw
// it on. Every call must be matched by a releaseStairTexture.
export function acquireStairTexture(finish) {
  if (!TEXTURE_RECIPE[finish]) return null
  let entry = textures.get(finish)
  if (!entry) {
    const canvas = typeof document === 'undefined' ? null : document.createElement('canvas')
    const ctx = canvas?.getContext?.('2d')
    if (!ctx) return null
    canvas.width = STAIR_TEXTURE_SIZE
    canvas.height = STAIR_TEXTURE_SIZE
    drawStairTexture(ctx, finish)
    const texture = new CanvasTexture(canvas)
    texture.wrapS = RepeatWrapping
    texture.wrapT = RepeatWrapping
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 8
    entry = { texture, users: 0 }
    textures.set(finish, entry)
  }
  entry.users += 1
  return entry.texture
}

// lets go of one hold on `finish`'s picture; it is freed when nobody holds it
export function releaseStairTexture(finish) {
  const entry = textures.get(finish)
  if (!entry) return
  entry.users -= 1
  if (entry.users <= 0) {
    entry.texture.dispose()
    textures.delete(finish)
  }
}

// how many finishes have a picture held right now (for tests)
export const heldStairTextures = () => textures.size
