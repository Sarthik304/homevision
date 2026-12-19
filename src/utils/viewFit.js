// Pan/zoom that frames every room in the 2D editor's canvas (framework-free, unit-testable).

// rooms are measured by their unrotated boxes — close enough for framing, and a rotated room still
// sits inside the margin
export function fitView(rooms, size, { sceneScale, padding, minZoom, maxZoom, margin = 40 }) {
  if (rooms.length === 0 || size.width <= 0 || size.height <= 0) return { scale: 1, x: 0, y: 0 }

  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  rooms.forEach((room) => {
    minX = Math.min(minX, room.x * sceneScale + padding)
    maxX = Math.max(maxX, (room.x + room.width) * sceneScale + padding)
    minY = Math.min(minY, room.y * sceneScale + padding)
    maxY = Math.max(maxY, (room.y + room.height) * sceneScale + padding)
  })

  const boundsWidth = maxX - minX
  const boundsHeight = maxY - minY
  const fitted = Math.min((size.width - margin * 2) / boundsWidth, (size.height - margin * 2) / boundsHeight)
  const scale = Math.min(maxZoom, Math.max(minZoom, fitted))

  return {
    scale,
    x: (size.width - boundsWidth * scale) / 2 - minX * scale,
    y: (size.height - boundsHeight * scale) / 2 - minY * scale,
  }
}
