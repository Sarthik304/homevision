// The finishing touches on a wall's room-facing surface — skirting board along the floor, frames
// around doors and windows, a sill under each window — as plain boxes, so the walls read as built
// rather than extruded. Framework-free: Room3D turns each piece into a mesh.
//
// Everything is in the wall's own terms: `x`/`w` run along the wall (0 = its start), `y`/`h` up from
// the floor, and `proud` is how far the piece stands out from the wall surface.
export const SKIRTING_HEIGHT = 0.1
export const SKIRTING_PROUD = 0.012
export const FRAME_WIDTH = 0.05
export const FRAME_PROUD = 0.015
export const SILL_PROUD = 0.05
export const SILL_HEIGHT = 0.03
const EPS = 1e-6

// the parts of [from, to] that no gap in `gaps` ([[start, end], ...]) covers
export function leftOver(from, to, gaps) {
  const pieces = []
  let cursor = from
  ;[...gaps]
    .sort((a, b) => a[0] - b[0])
    .forEach(([start, end]) => {
      if (start - cursor > EPS) pieces.push([cursor, Math.min(start, to)])
      cursor = Math.max(cursor, end)
    })
  if (to - cursor > EPS) pieces.push([cursor, to])
  return pieces.filter(([a, b]) => b - a > EPS)
}

// `openings`: [{ start, end, bottom, top, type: 'door' | 'window' }] along the wall;
// `extent`: [from, to] — the stretch of the wall whose surface faces the room (skirting and frames
// only go where there is surface to put them on)
export function wallTrimPieces(length, openings, [from, to]) {
  const lo = Math.max(0, from)
  const hi = Math.min(length, to)
  if (hi - lo < EPS) return []
  const inside = (o) => o.end > lo && o.start < hi
  const doors = openings.filter((o) => o.type === 'door' && inside(o))
  const windows = openings.filter((o) => o.type === 'window' && inside(o))
  const pieces = []

  // skirting runs between the doors' frames (a door has no skirting across it)
  leftOver(lo, hi, doors.map((d) => [d.start - FRAME_WIDTH, d.end + FRAME_WIDTH])).forEach(([a, b]) =>
    pieces.push({ kind: 'skirting', x: a, w: b - a, y: 0, h: SKIRTING_HEIGHT, proud: SKIRTING_PROUD })
  )

  doors.forEach(({ start, end, top }) => {
    pieces.push(
      { kind: 'frame', x: start - FRAME_WIDTH, w: FRAME_WIDTH, y: 0, h: top + FRAME_WIDTH, proud: FRAME_PROUD },
      { kind: 'frame', x: end, w: FRAME_WIDTH, y: 0, h: top + FRAME_WIDTH, proud: FRAME_PROUD },
      { kind: 'frame', x: start, w: end - start, y: top, h: FRAME_WIDTH, proud: FRAME_PROUD }
    )
  })

  windows.forEach(({ start, end, bottom, top }) => {
    pieces.push(
      { kind: 'frame', x: start - FRAME_WIDTH, w: FRAME_WIDTH, y: bottom, h: top - bottom + FRAME_WIDTH, proud: FRAME_PROUD },
      { kind: 'frame', x: end, w: FRAME_WIDTH, y: bottom, h: top - bottom + FRAME_WIDTH, proud: FRAME_PROUD },
      { kind: 'frame', x: start, w: end - start, y: top, h: FRAME_WIDTH, proud: FRAME_PROUD },
      // the sill: a ledge a little wider than the window, standing further out
      { kind: 'sill', x: start - FRAME_WIDTH - 0.02, w: end - start + 2 * (FRAME_WIDTH + 0.02), y: bottom - SILL_HEIGHT, h: SILL_HEIGHT, proud: SILL_PROUD }
    )
  })

  return pieces
}
