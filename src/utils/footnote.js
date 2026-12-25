// A small print line along the bottom of a saved picture (the wording is in constants/disclaimer.js).

// `text` broken into lines no wider than `maxWidth`, where measure(line) says how wide a line is
export function wrapLines(text, maxWidth, measure) {
  const lines = []
  let line = ''
  text.split(/\s+/).forEach((word) => {
    if (!word) return
    const attempt = line ? `${line} ${word}` : word
    if (line && measure(attempt) > maxWidth) {
      lines.push(line)
      line = word
    } else line = attempt
  })
  if (line) lines.push(line)
  return lines
}

const LINE_GAP = 1.3 // line height, in type sizes
const SIDE = 3 // the room kept free either side, in type sizes

// the type size for a picture this wide (small pictures keep it readable, big ones keep it in proportion)
export const footnoteSize = (width) => Math.max(11, Math.round(width / 90))

// the height of the strip a footnote needs at this width
export function footnoteHeight(text, width, size, measure) {
  return Math.ceil(wrapLines(text, width - size * SIDE * 2, measure).length * size * LINE_GAP + size * 1.8)
}

// writes `text` centred along the bottom of a canvas context `width` x `height` pixels, in `size`-pixel type
export function paintFootnote(ctx, { width, height }, text, { color, size }) {
  ctx.font = `400 ${size}px sans-serif`
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  const lines = wrapLines(text, width - size * SIDE * 2, (line) => ctx.measureText(line).width)
  lines.forEach((line, i) => ctx.fillText(line, width / 2, height - size * 0.9 - (lines.length - 1 - i) * size * LINE_GAP))
}

// A canvas holding `source` (a canvas or a loaded image) with a strip added below it that carries `text`
export function addFootnote(source, text, { background, color }) {
  const size = footnoteSize(source.width)
  const probe = document.createElement('canvas').getContext('2d')
  probe.font = `400 ${size}px sans-serif`
  const strip = footnoteHeight(text, source.width, size, (line) => probe.measureText(line).width)
  const canvas = document.createElement('canvas')
  canvas.width = source.width
  canvas.height = source.height + strip
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(source, 0, 0)
  paintFootnote(ctx, canvas, text, { color, size })
  return canvas
}

// The same for a picture that is a data URL; gives a data URL back (the picture as it was, if it will not load)
export function withFootnote(dataUrl, text, colors) {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => resolve(addFootnote(image, text, colors).toDataURL('image/png'))
    image.onerror = () => resolve(dataUrl)
    image.src = dataUrl
  })
}
