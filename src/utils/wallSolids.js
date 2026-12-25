import { WALL_HEIGHT } from '../constants/levels'

const EPS = 0.001

// splits a wall rectangle into solid boxes around its door/window openings
// (`top` is where the wall ends: a few millimetres short of the full height for interior walls — see Room3D's use of it — or the
// cut height when the 3D view is cut away; an opening that starts above `top` leaves the wall solid right up to it)
export function buildSolidSegments(length, openings, top = WALL_HEIGHT) {
  const bounds = new Set([0, length])
  openings.forEach((o) => {
    bounds.add(Math.max(0, Math.min(length, o.start)))
    bounds.add(Math.max(0, Math.min(length, o.end)))
  })
  const sorted = Array.from(bounds).sort((a, b) => a - b)

  const segments = []
  for (let i = 0; i < sorted.length - 1; i++) {
    const xa = sorted[i]
    const xb = sorted[i + 1]
    if (xb - xa < EPS) continue
    const mid = (xa + xb) / 2

    const blocked = openings
      .filter((o) => o.start <= mid && o.end >= mid)
      .map((o) => [o.bottom, o.top])
      .sort((a, b) => a[0] - b[0])

    const merged = []
    blocked.forEach(([b, t]) => {
      const last = merged[merged.length - 1]
      if (last && b <= last[1] + EPS) {
        last[1] = Math.max(last[1], t)
      } else {
        merged.push([b, t])
      }
    })

    let cursor = 0
    merged.forEach(([b, t]) => {
      const below = Math.min(b, top) // (a wall cut low ends before an opening that starts above it)
      if (below - cursor > EPS) segments.push({ x: xa, w: xb - xa, y: cursor, h: below - cursor })
      cursor = Math.max(cursor, t)
    })
    if (top - cursor > EPS) {
      segments.push({ x: xa, w: xb - xa, y: cursor, h: top - cursor })
    }
  }
  return segments
}
