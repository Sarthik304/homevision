import { BoxGeometry, BufferAttribute, BufferGeometry } from 'three'
import { applyWallUVs } from './wallUV'

// A wall is built from dozens of little boxes (the pieces between its doors and windows, its skirting,
// its frames…). Drawn one by one each costs the graphics card a separate job; joined into one geometry
// they cost one. This joins indexed geometries that have position, normal and uv (every box and plane
// here does) and frees the originals.
export function mergeGeometries(list) {
  if (list.length === 0) return null
  const vertexCount = list.reduce((sum, g) => sum + g.attributes.position.count, 0)
  const indexCount = list.reduce((sum, g) => sum + g.index.count, 0)
  const position = new Float32Array(vertexCount * 3)
  const normal = new Float32Array(vertexCount * 3)
  const uv = new Float32Array(vertexCount * 2)
  const index = new Uint32Array(indexCount)

  let vertexOffset = 0
  let indexOffset = 0
  list.forEach((g) => {
    position.set(g.attributes.position.array, vertexOffset * 3)
    normal.set(g.attributes.normal.array, vertexOffset * 3)
    uv.set(g.attributes.uv.array, vertexOffset * 2)
    for (let i = 0; i < g.index.count; i++) index[indexOffset + i] = g.index.array[i] + vertexOffset
    vertexOffset += g.attributes.position.count
    indexOffset += g.index.count
    g.dispose()
  })

  const merged = new BufferGeometry()
  merged.setAttribute('position', new BufferAttribute(position, 3))
  merged.setAttribute('normal', new BufferAttribute(normal, 3))
  merged.setAttribute('uv', new BufferAttribute(uv, 2))
  merged.setIndex(new BufferAttribute(index, 1))
  return merged
}

// one box, `w` x `h` x `d`, centred at (x, y, z). With `face` = [from, to] (measured along x from the box's
// centre) its +z face runs only that far, so the two ends are slanted: the cut of a mitre where two walls meet.
export function boxAt({ x, y, z, w, h, d, face }) {
  const box = new BoxGeometry(w, h, d)
  if (face) {
    const position = box.attributes.position
    for (let i = 0; i < position.count; i++) {
      if (position.getZ(i) > 0) position.setX(i, face[0] + ((position.getX(i) + w / 2) / w) * (face[1] - face[0]))
    }
    box.computeVertexNormals() // each face has its own vertices, so this gives every face a flat normal of its own
  }
  return box.translate(x, y, z)
}

// A vertical prism: a convex outline on the floor plan (`points`, each { x, y }: y is the plan's depth, z in the scene),
// from the floor up to `height`. Like a box, each face has its own vertices and a flat normal, so it merges with them.
export function prismAt(points, height) {
  const positions = []
  const normals = []
  const uvs = []
  const index = []
  const centre = points.reduce((c, p) => ({ x: c.x + p.x / points.length, y: c.y + p.y / points.length }), { x: 0, y: 0 })
  // a face from its corners (fanned from the first), wound so that it faces `outward`
  const face = (corners, outward) => {
    const base = positions.length / 3
    corners.forEach(([x, y, z]) => {
      positions.push(x, y, z)
      normals.push(outward[0], outward[1], outward[2])
      uvs.push(x, z)
    })
    for (let i = 1; i < corners.length - 1; i++) {
      const [a, b, c] = [corners[0], corners[i], corners[i + 1]]
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
      const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
      const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
      const facing = normal[0] * outward[0] + normal[1] * outward[1] + normal[2] * outward[2] >= 0
      index.push(base, base + (facing ? i : i + 1), base + (facing ? i + 1 : i))
    }
  }
  face(points.map((p) => [p.x, height, p.y]), [0, 1, 0])
  face(points.map((p) => [p.x, 0, p.y]), [0, -1, 0])
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length]
    const edge = [q.x - p.x, q.y - p.y]
    const length = Math.hypot(edge[0], edge[1]) || 1
    let normal = [edge[1] / length, 0, -edge[0] / length]
    if (normal[0] * ((p.x + q.x) / 2 - centre.x) + normal[2] * ((p.y + q.y) / 2 - centre.y) < 0) normal = [-normal[0], 0, -normal[2]]
    face([[p.x, 0, p.y], [q.x, 0, q.y], [q.x, height, q.y], [p.x, height, p.y]], normal)
  })
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3))
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  geometry.setIndex(new BufferAttribute(new Uint32Array(index), 1))
  return geometry
}

// all these boxes as a single geometry (null when there are none). With `uv` ({ length, tile }: see wallUV.js) every box's texture coordinates are laid
// out in metres along and up its wall, for a wall finish's picture; without it they are the box's own 0-1 on each face, as they have always been
export const boxesToGeometry = (boxes, uv) => mergeGeometries(boxes.map((box) => (uv ? applyWallUVs(boxAt(box), uv) : boxAt(box))))
