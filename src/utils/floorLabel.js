// The little name tag that stands beside each floor when the floors are spread apart ("Ground floor", "Level 1"): drawn on a canvas, so it
// can be a picture in the 3D scene and so goes into the saved image and the plan pack with the rest of the view.
export const LABEL_HEIGHT_PX = 26 // how tall the tag is on screen, whatever the zoom

// -> { canvas, aspect } (width over height), or null where there is no 2D canvas to draw on
export function drawFloorLabel(text, { background, border, ink }, scale = 2) {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext?.('2d')
  if (!ctx) return null
  const height = 28 * scale
  const font = `700 ${14 * scale}px system-ui, -apple-system, "Segoe UI", sans-serif`
  ctx.font = font
  const width = Math.ceil(ctx.measureText(text).width + 24 * scale)
  canvas.width = width
  canvas.height = height
  ctx.font = font // (resizing a canvas clears what was set on it)
  const line = 1.5 * scale
  const r = height / 2 - line
  ctx.beginPath()
  ctx.moveTo(line + r, line)
  ctx.lineTo(width - line - r, line)
  ctx.arc(width - line - r, height / 2, r, -Math.PI / 2, Math.PI / 2)
  ctx.lineTo(line + r, height - line)
  ctx.arc(line + r, height / 2, r, Math.PI / 2, (3 * Math.PI) / 2)
  ctx.closePath()
  ctx.fillStyle = background
  ctx.fill()
  ctx.lineWidth = line
  ctx.strokeStyle = border
  ctx.stroke()
  ctx.fillStyle = ink
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, width / 2, height / 2 + scale * 0.5)
  return { canvas, aspect: width / height }
}
