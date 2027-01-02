// How close the camera's near plane is put.
//
// The graphics card keeps one number per pixel to say how far away a surface is, and that number has only so many steps. They are
// spread so that most are used up close to the near plane: with it at 10 cm, two surfaces 2 mm apart can be told apart up to about 20 m
// away and no further, and beyond that they flicker. Pushing the near plane out to just short of the house makes the steps finer
// everywhere it matters. Nothing is ever cut off, because the plane never gets past a fifth of the way to the nearest bit of the house.

export const NEAR_MIN = 0.1 // metres: what it is when the camera is in the house, walking, or up close
export const NEAR_MAX = 1.5 // metres: the furthest it is put, however far away the camera is
const SHARE = 0.2 // the plane is at most this share of the way to the house
const MARGIN = 1 // metres of slack round the house (trees, steps and the like standing just outside it)

// the near plane for a camera at `position` (x, y, z) looking at a house that is `width` by `depth` on the ground, centred on the
// origin, and `height` tall, its underside a little below the ground (as the 3D view puts it)
export function nearPlaneFor(position, { width, depth, height }) {
  const [x, y, z] = position
  const dx = Math.max(0, Math.abs(x) - width / 2 - MARGIN)
  const dz = Math.max(0, Math.abs(z) - depth / 2 - MARGIN)
  const dy = Math.max(0, y - height - MARGIN, -MARGIN - 0.1 - y)
  const away = Math.hypot(dx, dy, dz)
  return Math.min(NEAR_MAX, Math.max(NEAR_MIN, away * SHARE))
}
