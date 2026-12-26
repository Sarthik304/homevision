// The shapes the soft highlight is drawn in when the mouse rests on something of the plan. Flat point lists [x1, y1, x2, y2, ...] in
// the local pixels of whatever is being pointed at (the plan puts them onto its own layer). Framework-free for unit testing.

// a width x height box
export const boxPoints = (width, height) => [0, 0, width, 0, width, height, 0, height]

// a band `half` either side of the stretch of a wall from `start` to `end` along it (from `from` towards `to`)
export function bandPoints(from, to, start, end, half) {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const length = Math.hypot(dx, dy)
  if (length < 1e-9) return []
  const ux = dx / length
  const uy = dy / length
  const nx = -uy * half
  const ny = ux * half
  const a = [from.x + ux * start, from.y + uy * start]
  const b = [from.x + ux * end, from.y + uy * end]
  return [a[0] + nx, a[1] + ny, b[0] + nx, b[1] + ny, b[0] - nx, b[1] - ny, a[0] - nx, a[1] - ny]
}

// how far along a wall `from`..`to` the point is (pixels from `from`, not kept to the wall)
export function alongWall(from, to, point) {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const length = Math.hypot(dx, dy)
  return length < 1e-9 ? 0 : ((point.x - from.x) * dx + (point.y - from.y) * dy) / length
}

// the door or window (of [{ id, start, end }], in pixels along the wall) the point `at` is over, with a pixel to spare; else null
export function openingUnder(openings, at, slack = 2) {
  return openings.find((o) => at >= o.start - slack && at <= o.end + slack) ?? null
}

// `#rrggbb` with an opacity: 'rgba(0, 88, 163, 0.12)'. Anything else comes back as it was.
export function withAlpha(hex, alpha) {
  const match = /^#([0-9a-f]{6})$/i.exec(hex ?? '')
  if (!match) return hex
  const n = parseInt(match[1], 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`
}
