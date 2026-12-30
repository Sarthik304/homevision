import { BufferAttribute, BufferGeometry } from 'three'

// Where a wallpaper's photo lands on a wall's face, in the 3D view. A wall is built as a handful of boxes (the stretches between its doors and
// windows, above and below them: see Room3D.jsx), merged into one geometry whose every face has vertices and a flat normal of its own. A face with a
// wallpaper is cut out of that geometry (`splitFace`) and given texture coordinates of its own (`paperUVs`), so the wall's top, its ends, the
// reveals of its doors and windows, and the other face keep their paint. The coordinates are worked out from where each vertex is, not from its box,
// so the photo carries on across the pieces on either side of a door and above and below a window like real wallpaper. Framework-free (three's
// geometry only), for testing.

// a triangle looks along the wall's z when its normal's z is this close to +1 or -1
const FACING = 0.9

// a geometry made of just these triangles (indices into `geometry`'s own list of them), each vertex with its position, normal and uv
function pick(geometry, triangles) {
  if (triangles.length === 0) return null
  const position = geometry.attributes.position
  const normal = geometry.attributes.normal
  const uv = geometry.attributes.uv
  const index = geometry.index
  const used = new Map() // old vertex -> new vertex
  const vertices = []
  const newIndex = []
  triangles.forEach((t) =>
    [0, 1, 2].forEach((corner) => {
      const old = index.getX(t * 3 + corner)
      if (!used.has(old)) {
        used.set(old, vertices.length)
        vertices.push(old)
      }
      newIndex.push(used.get(old))
    })
  )
  const copy = (attribute, size) => {
    const array = new Float32Array(vertices.length * size)
    vertices.forEach((old, i) => {
      for (let k = 0; k < size; k++) array[i * size + k] = attribute.array[old * size + k]
    })
    return new BufferAttribute(array, size)
  }
  const picked = new BufferGeometry()
  picked.setAttribute('position', copy(position, 3))
  picked.setAttribute('normal', copy(normal, 3))
  picked.setAttribute('uv', copy(uv, 2))
  picked.setIndex(new BufferAttribute(new Uint32Array(newIndex), 1))
  return picked
}

// Splits a wall's geometry in two: `face` has the triangles that look along the wall's z toward `sign` (+1 or -1: the face of the wall that is
// papered) and `rest` has all the others (either is null when it has none). The geometry given is left as it is (and still has to be disposed).
export function splitFace(geometry, sign) {
  const normal = geometry.attributes.normal
  const index = geometry.index
  const onFace = []
  const others = []
  for (let t = 0; t < index.count / 3; t++) {
    ;(normal.getZ(index.getX(t * 3)) * sign > FACING ? onFace : others).push(t)
  }
  return { face: pick(geometry, onFace), rest: pick(geometry, others) }
}

// the length of one copy of a pattern up the wall: as wide as `size` across, in the photo's own proportions
export const patternHeight = (size, aspect) => size / (aspect > 0 ? aspect : 1)

// Gives a face cut out by splitFace its texture coordinates (in repeats of the photo). `u` runs left to right as the face is seen (the photo is never
// mirrored, from either side) and `v` up from the floor.
//   'fill'  the photo covers the face from its left edge to its right edge, and from the floor to `height` (the wall's own height, not the part of it
//           the 3D view's Walls slider leaves): u and v are kept between 0 and 1, so the bits of wall that run past the face at a corner are smeared, not repeated
//   'tile'  the photo is `size` metres wide and as high as its proportions (`aspect`, width over height) make it, starting at the face's left edge and the
//           floor, and repeating over the rest
// The geometry is changed and returned.
export function paperUVs(geometry, { mode, size, aspect = 1, height }) {
  const position = geometry.attributes.position
  const normal = geometry.attributes.normal
  const uv = geometry.attributes.uv
  const across = normal.getZ(0) >= 0 ? 1 : -1 // (seen from the other side of the wall, left and right swap)
  let low = Infinity
  let high = -Infinity
  for (let i = 0; i < position.count; i++) {
    const s = across * position.getX(i)
    low = Math.min(low, s)
    high = Math.max(high, s)
  }
  const fill = mode !== 'tile'
  const wide = fill ? Math.max(high - low, 1e-6) : size
  const tall = fill ? height : patternHeight(size, aspect)
  for (let i = 0; i < position.count; i++) {
    const u = (across * position.getX(i) - low) / wide
    const v = position.getY(i) / tall
    uv.setXY(i, fill ? Math.min(1, Math.max(0, u)) : u, fill ? Math.min(1, Math.max(0, v)) : v)
  }
  uv.needsUpdate = true
  return geometry
}
