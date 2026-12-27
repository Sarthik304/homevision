// Where a wall finish's picture lands on a wall, in METRES. A wall is a handful of boxes (the stretches between its doors and windows, above
// and below them, and the pieces that close its corners), all in the wall's own frame: x runs along it from its middle, y up from the floor, z
// across it. Each vertex of each box gets a texture coordinate worked out from where it is, not from how big its box is, so that
//   - a brick is the same size on a 2 m wall as on a 12 m one (a box's own 0-1 coordinates would stretch the picture to fit it),
//   - the pieces on either side of a door, and above and below a window, carry on the same bricks, and
//   - a lowered wall, a wall cut down by the 3D view's Walls slider, a turned room and an L-shaped room all follow, as they are the same boxes.
// `tile` is the real size [along, up], in metres, of the one square picture before it repeats (constants/wallFinishes.js).
// Framework-free, for testing.

// The coordinates ([u, v], in repeats of the picture) of a point (x, y, z) on a face looking along `normal`, in a wall `length` long.
//   - a face that looks along the wall's z (the two big faces): u runs left to right as it is seen, starting at the corner at the viewer's
//     left; v runs up from the floor, so the first course of bricks sits on the floor
//   - a face that looks along x (the end of a wall): u across the end, as it is seen
//   - a face that looks up or down (the top of a wall): u along the wall, v across it (as seen from above, with the wall's far side at the top)
// The picture is never mirrored, from either side.
export function wallUV([x, y, z], [nx, ny, nz], length, [tileAlong, tileUp]) {
  const ax = Math.abs(nx)
  const ay = Math.abs(ny)
  const az = Math.abs(nz)
  if (ay > ax && ay > az) return [(x + length / 2) / tileAlong, (ny >= 0 ? -z : z) / tileUp]
  if (az >= ax) return [(nz >= 0 ? x + length / 2 : length / 2 - x) / tileAlong, y / tileUp]
  return [(nx >= 0 ? -z : z) / tileAlong, y / tileUp]
}

// Gives a geometry (a wall's box, already moved into place, with a normal and a position for every vertex) texture coordinates in metres. The
// geometry is changed and returned.
export function applyWallUVs(geometry, { length, tile }) {
  const position = geometry.attributes.position
  const normal = geometry.attributes.normal
  const uv = geometry.attributes.uv
  for (let i = 0; i < position.count; i++) {
    const [u, v] = wallUV([position.getX(i), position.getY(i), position.getZ(i)], [normal.getX(i), normal.getY(i), normal.getZ(i)], length, tile)
    uv.setXY(i, u, v)
  }
  uv.needsUpdate = true
  return geometry
}
