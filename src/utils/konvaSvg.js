// Turns what is drawn on a Konva layer into SVG elements, so a vector drawing of the 2D plan is exactly what is on the screen
// (the same walls, doors, furniture, stairs) without a second copy of the drawing code to keep in step with it.
//
// It only needs the few things a Konva node can say about itself (class, visibility, name, children, the transform from its
// own corner to the layer's, its paint), so it is tested with plain stand-ins. Every shape comes out in the layer's own
// coordinates (a metre is SCALE pixels), with its transform written as one matrix. Only the shapes the plan uses are
// understood: rectangles, lines (open or closed), circles, arrows and the name on a custom item's box; anything else is left out.

export const FURNITURE_LABEL = 'furniture-label' // the name of the Konva text that is a custom item's name

const round = (value, places = 3) => String(Math.round(value * 10 ** places) / 10 ** places)
export const escapeXml = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c])

// a Konva getter, or the attribute when it is not a Konva node
const read = (node, key) => (typeof node[key] === 'function' ? node[key]() : node.attrs?.[key])
const NO_PAINT = new Set([undefined, null, '', 'none', 'transparent'])
const paintOf = (value) => (NO_PAINT.has(value) ? 'none' : value)

// what a shape's fill and line look like, as SVG attributes
function look(node, { filled = true } = {}) {
  const fill = filled ? paintOf(read(node, 'fill')) : 'none'
  const stroke = paintOf(read(node, 'stroke'))
  const width = read(node, 'strokeWidth')
  let text = ` fill="${escapeXml(fill)}"`
  if (stroke !== 'none' && width !== 0) {
    text += ` stroke="${escapeXml(stroke)}" stroke-width="${round(width ?? 2)}"`
    const cap = read(node, 'lineCap')
    const join = read(node, 'lineJoin')
    const dash = read(node, 'dash')
    if (cap && cap !== 'butt') text += ` stroke-linecap="${cap}"`
    if (join && join !== 'miter') text += ` stroke-linejoin="${join}"`
    if (Array.isArray(dash) && dash.length && read(node, 'dashEnabled') !== false) text += ` stroke-dasharray="${dash.map((d) => round(d)).join(' ')}"`
  }
  return text
}

// "a b c d e f": where a point of the shape ends up in the layer's coordinates
function matrixOf(node, root) {
  const m = node.getAbsoluteTransform(root).getMatrix()
  return ` transform="matrix(${m.slice(0, 6).map((v) => round(v, 5)).join(' ')})"`
}

const pairs = (flat) => {
  const list = []
  for (let i = 0; i + 1 < flat.length; i += 2) list.push([flat[i], flat[i + 1]])
  return list
}
const pointList = (flat) => pairs(flat).map(([x, y]) => `${round(x, 2)},${round(y, 2)}`).join(' ')

// the head of an arrow: a triangle at the last point, pointing along the last stretch of the line
function arrowHead(node, flat, root) {
  const points = pairs(flat)
  if (points.length < 2) return ''
  const [tx, ty] = points[points.length - 1]
  const [fx, fy] = points[points.length - 2]
  const length = Math.hypot(tx - fx, ty - fy)
  if (length === 0) return ''
  const ux = (tx - fx) / length
  const uy = (ty - fy) / length
  const long = read(node, 'pointerLength') ?? 10
  const wide = read(node, 'pointerWidth') ?? 10
  const bx = tx - ux * long
  const by = ty - uy * long
  const corners = [[tx, ty], [bx - uy * (wide / 2), by + ux * (wide / 2)], [bx + uy * (wide / 2), by - ux * (wide / 2)]]
  return `<polygon points="${pointList(corners.flat())}"${look(node)}${matrixOf(node, root)}/>`
}

function shapeToSvg(node, root, opacity) {
  const kind = node.getClassName()
  const extra = opacity < 0.999 ? ` opacity="${round(opacity, 3)}"` : ''
  if (kind === 'Rect') {
    const radius = read(node, 'cornerRadius')
    const r = typeof radius === 'number' && radius > 0 ? ` rx="${round(radius)}" ry="${round(radius)}"` : ''
    return `<rect width="${round(read(node, 'width') ?? 0)}" height="${round(read(node, 'height') ?? 0)}"${r}${look(node)}${matrixOf(node, root)}${extra}/>`
  }
  if (kind === 'Circle') {
    return `<circle r="${round(read(node, 'radius') ?? 0)}"${look(node)}${matrixOf(node, root)}${extra}/>`
  }
  if (kind === 'Line') {
    const flat = read(node, 'points') ?? []
    if (flat.length < 4) return ''
    return read(node, 'closed')
      ? `<polygon points="${pointList(flat)}"${look(node)}${matrixOf(node, root)}${extra}/>`
      : `<polyline points="${pointList(flat)}"${look(node, { filled: false })}${matrixOf(node, root)}${extra}/>`
  }
  if (kind === 'Text' && String(read(node, 'name') ?? '').split(/\s+/).includes(FURNITURE_LABEL)) {
    // (only the name on a custom item's box: centred in the box the text is given, in the one font; other text on the plan is written by the drawing itself)
    const text = read(node, 'text')
    if (!text) return ''
    const width = read(node, 'width') ?? 0
    const height = read(node, 'height') ?? 0
    const fill = paintOf(read(node, 'fill'))
    return `<text x="${round(width / 2)}" y="${round(height / 2)}" text-anchor="middle" dominant-baseline="central" font-family="sans-serif" font-weight="bold" font-size="${round(read(node, 'fontSize') ?? 12)}" fill="${escapeXml(fill)}"${matrixOf(node, root)}${extra}>${escapeXml(text)}</text>`
  }
  if (kind === 'Arrow') {
    const flat = read(node, 'points') ?? []
    if (flat.length < 4) return ''
    return `<g${extra}><polyline points="${pointList(flat)}"${look(node, { filled: false })}${matrixOf(node, root)}/>${arrowHead(node, flat, root)}</g>`
  }
  return ''
}

// -> the SVG elements for everything under `root` (a layer or a group), in the order they are drawn.
// `skip` are names (Konva `name`s): a node with one of them, and everything inside it, is left out. Hidden nodes and the nearly
// invisible ones that are only there to be clicked on (opacity under `minOpacity`) are left out too.
export function konvaToSvg(root, { skip = [], minOpacity = 0.02 } = {}) {
  const out = []
  const visit = (node) => {
    const names = String(read(node, 'name') ?? '').split(/\s+/)
    if (names.some((name) => skip.includes(name))) return
    if (node.isVisible && !node.isVisible()) return
    const kind = node.getClassName()
    if (kind === 'Group' || kind === 'Layer') {
      node.getChildren().forEach(visit)
      return
    }
    const opacity = node.getAbsoluteOpacity ? node.getAbsoluteOpacity() : 1
    if (opacity < minOpacity) return
    const element = shapeToSvg(node, root, opacity)
    if (element) out.push(element)
  }
  root.getChildren().forEach(visit)
  return out
}
