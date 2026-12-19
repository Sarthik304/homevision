import { BoxGeometry, BufferAttribute, BufferGeometry } from 'three'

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

// one box, `w` x `h` x `d`, centred at (x, y, z)
export const boxAt = ({ x, y, z, w, h, d }) => new BoxGeometry(w, h, d).translate(x, y, z)

// all these boxes as a single geometry (null when there are none)
export const boxesToGeometry = (boxes) => mergeGeometries(boxes.map(boxAt))
