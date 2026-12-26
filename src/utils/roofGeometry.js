// The roof (see roofPlan.js for where it goes) as 3D shapes: the surface of every piece of roof joined into one geometry, and the
// walls round its edge into one for each colour they are painted — a handful of draw calls for a whole house, however many
// rooms and floors it has. Nothing here is a component, so it can be checked without a browser.
import { BufferAttribute, BufferGeometry } from 'three'
import { STOREY_HEIGHT, WALL_HEIGHT, levelElevation } from '../constants/levels'
import { PARAPET_HEIGHT, ROOF_COLORS } from '../constants/roof'
import { mergeGeometries, prismAt } from './mergeGeometries'

const SLAB_SINK = 0.003 // the slab's top sits this far under the floor of a room above, as the slab under every upper room does (Room3D)
const SURFACE_LIFT = 0.006 // the tiles or screed lie this far above the top of the slab (6 mm: nobody sees it)

// the top of the slab of the floor `level`, in metres above the ground
export const roofTop = (level) => levelElevation(level) + STOREY_HEIGHT - SLAB_SINK
// the underside of that slab: exactly where the walls end
export const roofBottom = (level) => levelElevation(level) + WALL_HEIGHT

const points = (polygon) => polygon.map(([x, y]) => ({ x, y }))
const raised = (geometry, y) => geometry.translate(0, y, 0)

// Just the top of a convex piece, at height `y`, facing up (texture coordinates in metres). The roof is a surface, not a block:
// a block's sides, where pieces that overlap meet, show as a faint dotted line across the roof wherever one of them reaches
// the surface of the next.
function surfaceAt(polygon, y) {
  const flat = new BufferGeometry()
  const position = new Float32Array(polygon.length * 3)
  const normal = new Float32Array(polygon.length * 3)
  const uv = new Float32Array(polygon.length * 2)
  polygon.forEach(([x, z], i) => {
    position.set([x, y, z], i * 3)
    normal.set([0, 1, 0], i * 3)
    uv.set([x, z], i * 2)
  })
  // anticlockwise on the plan is clockwise seen from above (the plan's y is the scene's z), so the fan runs the other way round
  const index = []
  for (let i = 1; i < polygon.length - 1; i++) index.push(0, i + 1, i)
  flat.setAttribute('position', new BufferAttribute(position, 3))
  flat.setAttribute('normal', new BufferAttribute(normal, 3))
  flat.setAttribute('uv', new BufferAttribute(uv, 2))
  flat.setIndex(new BufferAttribute(new Uint32Array(index), 1))
  return flat
}

// -> { surface, edges: [{ color, geometry }] }, each geometry null when there is none. `surface` is the tiles or screed; `edges`
// are the wall that goes up round the roof: from the top of the floor's walls (it is the edge of the slab, painted like them) up
// to the top of the parapet, which is low on a roof and tall on a terrace. The caller owns the geometries (and disposes them).
export function roofGeometry(plan, mode) {
  const surface = []
  const walls = new Map() // colour -> geometries
  const parapet = PARAPET_HEIGHT[mode] ?? PARAPET_HEIGHT.roof

  plan.forEach(({ level, pieces, parapets }) => {
    pieces.forEach((piece) => surface.push(surfaceAt(piece, roofTop(level) + SURFACE_LIFT)))
    parapets.forEach(({ quad, color }) => {
      const key = color ?? ROOF_COLORS.parapet
      if (!walls.has(key)) walls.set(key, [])
      walls.get(key).push(raised(prismAt(points(quad), roofTop(level) - roofBottom(level) + parapet), roofBottom(level)))
    })
  })

  return {
    surface: mergeGeometries(surface),
    edges: [...walls].map(([color, geometries]) => ({ color, geometry: mergeGeometries(geometries) })),
  }
}
