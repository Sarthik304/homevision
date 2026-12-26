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
