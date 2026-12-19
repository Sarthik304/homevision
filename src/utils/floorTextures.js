import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'

// Floor patterns drawn once on a small canvas, in light greys: the room's floor colour multiplies them,
// so one pattern serves every colour. Each covers exactly one metre square and tiles seamlessly, so a
// room just repeats it as many times as it is metres wide and deep.
const SIZE = 512

// a small deterministic random generator, so a floor looks the same every time it is drawn
function seeded(seed) {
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

// every value in the pattern, so the drawing can be checked without a canvas
export const WOOD_ROWS = 8 // planks 12.5 cm wide
export const TILES_PER_SIDE = 2 // 50 cm tiles

export function drawFloorPattern(ctx, kind) {
  const random = seeded(kind.length * 9973 + kind.charCodeAt(0))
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
  } else if (kind === 'carpet') {
    ctx.fillStyle = grey(0.88)
    ctx.fillRect(0, 0, SIZE, SIZE)
    for (let i = 0; i < 9000; i++) {
      ctx.fillStyle = random() < 0.5 ? 'rgba(0,0,0,0.09)' : 'rgba(255,255,255,0.18)'
      ctx.fillRect(random() * SIZE, random() * SIZE, 1 + random(), 1 + random())
    }
  }
}

const canvases = new Map()
function patternCanvas(kind) {
  if (!canvases.has(kind)) {
    const canvas = document.createElement('canvas')
    canvas.width = SIZE
    canvas.height = SIZE
    drawFloorPattern(canvas.getContext('2d'), kind)
    canvases.set(kind, canvas)
  }
  return canvases.get(kind)
}

// a texture of `kind` repeating `repeatX` x `repeatY` times (null for a plain floor). Each room gets
// its own texture object (they differ in repeat) over the one drawing; dispose it when done.
export function createFloorTexture(kind, repeatX, repeatY) {
  if (!kind || kind === 'plain') return null
  const texture = new CanvasTexture(patternCanvas(kind))
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  texture.repeat.set(repeatX, repeatY)
  return texture
}
