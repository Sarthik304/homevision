// Pan/zoom that frames every room (and any stair or car, tree or gate standing outside the house, and the plot when there is one) in the 2D editor's canvas
// (framework-free, unit-testable).
import { houseBounds } from './houseBounds'

const PLOT_LABEL_REACH = 26 // px above the plot's top line the plot's size label reaches, so it is not framed off the top of the canvas

// rooms are measured by their unrotated boxes — close enough for framing, and a rotated room still
// sits inside the margin
export function fitView(rooms, size, { sceneScale, padding, minZoom, maxZoom, margin = 40, plot = null }) {
  if ((rooms.length === 0 && !plot) || size.width <= 0 || size.height <= 0) return { scale: 1, x: 0, y: 0 }

  const box = houseBounds(rooms, plot, true)
  const minX = box.minX * sceneScale + padding
  const maxX = box.maxX * sceneScale + padding
  const minY = box.minY * sceneScale + padding
  const maxY = box.maxY * sceneScale + padding

  const boundsWidth = maxX - minX
  const boundsHeight = maxY - minY
  // the plot's label sits just above its top line: when that line is the top of everything, the top margin leaves room for it
  const marginTop = plot && Math.abs(plot.y * sceneScale + padding - minY) < 0.5 ? Math.max(margin, PLOT_LABEL_REACH) : margin
  const fitted = Math.min((size.width - margin * 2) / boundsWidth, (size.height - marginTop - margin) / boundsHeight)
  const scale = Math.min(maxZoom, Math.max(minZoom, fitted))

  return {
    scale,
    x: (size.width - boundsWidth * scale) / 2 - minX * scale,
    y: marginTop + (size.height - marginTop - margin - boundsHeight * scale) / 2 - minY * scale,
  }
}

// How close the plan may be zoomed in. On a laptop (the canvas of a 1366x768 window with the panel beside it) that is `base`
// (300%). A bigger canvas, a desktop monitor, gets a proportionally closer limit, so the plan can fill it instead of floating
// in the middle at laptop size. A phone or a tablet, with a smaller canvas than that, keeps `base`.
const LAPTOP_CANVAS = { width: 1006, height: 712 }
export function maxZoomFor(size, base) {
  const roomier = Math.min(size.width / LAPTOP_CANVAS.width, size.height / LAPTOP_CANVAS.height)
  return base * Math.max(1, roomier)
}

const near = (a, b, tolerance) => Math.abs(a - b) <= tolerance
const sameView = (a, b) => near(a.scale, b.scale, 0.005 * b.scale) && near(a.x, b.x, 1.5) && near(a.y, b.y, 1.5)

// Where the plan goes when the canvas changes size (the window is resized, the phone is turned). `view` is { scale, x, y } as it
// is now; `fitFrom` and `fitTo` are the views that frame the whole plan for the old and the new size. A plan nobody has zoomed or
// moved (it is still the framing for the old size) is framed again for the new one. One someone has zoomed or moved keeps its zoom,
// and what was in the middle of the canvas stays in the middle (never past `maxZoom`, the new size's limit).
export function viewAfterResize({ view, from, to, fitFrom, fitTo, maxZoom }) {
  if (sameView(view, fitFrom)) return fitTo
  const scale = Math.min(view.scale, maxZoom)
  const focus = { x: (from.width / 2 - view.x) / view.scale, y: (from.height / 2 - view.y) / view.scale } // (the plan point in the middle of the old canvas)
  return { scale, x: to.width / 2 - focus.x * scale, y: to.height / 2 - focus.y * scale }
}
