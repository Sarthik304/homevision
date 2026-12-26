// How a custom item's name is written on its box: in the 2D plan (the size and turn of the text that fits the box) and in 3D (drawn on a
// small canvas that lies on top of the box). Framework-free apart from the canvas it is handed, for testing.

// ---- 2D: the plan's pixels
const MIN_FONT = 5
const MAX_FONT = 12

// -> { length, thickness, size, turn }: the text runs along the box's longer side, `turn` degrees from the box's own turn, in a font `size` that
// fits across the box; null for a box too small to write a name on
export function labelFit(width, height) {
  const alongHeight = height > width // (a box deeper than it is wide has its name running down it)
  const length = alongHeight ? height : width
  const thickness = alongHeight ? width : height
  const size = Math.min(MAX_FONT, Math.floor(thickness * 0.6))
  return size < MIN_FONT ? null : { length, thickness, size, turn: alongHeight ? -90 : 0 }
}

// ---- 3D: metres
export const MIN_BOX_SIDE = 0.25 // the shorter side a box needs for its name to be worth drawing
const LONG_SIDE = 256 // pixels along the longer side of the canvas
const MIN_SHORT_SIDE = 28

export function drawBoxLabel(canvas, text, longMetres, shortMetres) {
  const width = LONG_SIDE
  const height = Math.max(MIN_SHORT_SIDE, Math.round((LONG_SIDE * shortMetres) / longMetres))
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, width, height)
  let size = Math.min(height * 0.6, 56)
  ctx.font = `bold ${size}px sans-serif`
  const measured = ctx.measureText(text).width
  if (measured > width * 0.92) {
    size = Math.max(10, (size * width * 0.92) / measured)
    ctx.font = `bold ${size}px sans-serif`
  }
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.lineWidth = Math.max(3, size / 6)
  ctx.strokeStyle = 'rgba(255,255,255,0.95)' // a halo, so it reads on any colour
  ctx.strokeText(text, width / 2, height / 2)
  ctx.fillStyle = '#1f2937'
  ctx.fillText(text, width / 2, height / 2)
}

