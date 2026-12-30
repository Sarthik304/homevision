// The solid shapes of a stair for the 3D view, as geometries in metres from the stair's own footprint corner (y is up). The shapes come from
// utils/stairs.js (the steps and the rail lines); this turns them into surfaces for the look the stair has (utils/stairStyle.js):
//   - the steps: solid blocks as ever, or (open steps) thin slabs with air between them, a slim beam under each long side of a flight,
//     and a landing as a thicker slab on four posts;
//   - the railing along each open side: thin bars as ever, a glass panel under a slim bar, a solid wall, or nothing.
// Every geometry has its texture coordinates laid out in metres (see withMetreUVs), so a finish's picture comes out the same size on every step.
import { BoxGeometry, BufferAttribute, BufferGeometry, Euler, Matrix4, Quaternion, Vector3 } from 'three'
import { STAIR_RISER, STAIR_STEPS, stairHeading, stairParts, stairRails, stairSteps } from './stairs'
import { STOREY_HEIGHT } from '../constants/levels'
import { boxAt, mergeGeometries, prismAt } from './mergeGeometries'
import { STAIR_DETAIL, stairRail, stairRisers } from './stairStyle'

const EPS = 1e-6

// Texture coordinates in metres: each face is laid out flat by the way it faces (a top by its place on the plan, a side by its place along
// the stair and its height), so a picture repeats every metre however long or short a step is. Changes `geometry` and gives it back.
export function withMetreUVs(geometry) {
  if (!geometry) return geometry
  const position = geometry.attributes.position
  const normal = geometry.attributes.normal
  const uv = new Float32Array(position.count * 2)
  for (let i = 0; i < position.count; i++) {
    const nx = Math.abs(normal.getX(i))
    const ny = Math.abs(normal.getY(i))
    const nz = Math.abs(normal.getZ(i))
    let u
    let v
    if (ny >= nx && ny >= nz) {
      u = position.getX(i)
      v = position.getZ(i)
    } else if (nx >= nz) {
      u = position.getZ(i)
      v = position.getY(i)
    } else {
      u = position.getX(i)
      v = position.getY(i)
    }
    uv[i * 2] = u
    uv[i * 2 + 1] = v
  }
  geometry.setAttribute('uv', new BufferAttribute(uv, 2))
  return geometry
}

// ---- solids made from corners: flat-shaded convex faces, collected and made into one geometry
class Faces {
  constructor() {
    this.positions = []
    this.normals = []
    this.index = []
  }

  // one convex polygon from its corners [[x, y, z], ...]; with `inside` (a point inside the solid it is a face of) it is wound to face away from that point
  polygon(corners, inside = null) {
    let points = corners
    let normal = [0, 0, 0]
    // (Newell's method: the normal of any flat polygon, however it is wound)
    corners.forEach((p, i) => {
      const q = corners[(i + 1) % corners.length]
      normal[0] += (p[1] - q[1]) * (p[2] + q[2])
      normal[1] += (p[2] - q[2]) * (p[0] + q[0])
      normal[2] += (p[0] - q[0]) * (p[1] + q[1])
    })
    const length = Math.hypot(...normal) || 1
    normal = normal.map((n) => n / length)
    if (inside) {
      const middle = corners.reduce((sum, p) => [sum[0] + p[0] / corners.length, sum[1] + p[1] / corners.length, sum[2] + p[2] / corners.length], [0, 0, 0])
      const away = [middle[0] - inside[0], middle[1] - inside[1], middle[2] - inside[2]]
      if (normal[0] * away[0] + normal[1] * away[1] + normal[2] * away[2] < 0) {
        normal = normal.map((n) => -n)
        points = [...corners].reverse()
      }
    }
    const base = this.positions.length / 3
    points.forEach((p) => {
      this.positions.push(p[0], p[1], p[2])
      this.normals.push(normal[0], normal[1], normal[2])
    })
    for (let i = 1; i < points.length - 1; i++) this.index.push(base, base + i, base + i + 1)
    return this
  }

  // a solid with two parallel faces `a` and `b` (four corners each, a[i] across from b[i])
  prism(a, b) {
    const all = [...a, ...b]
    const middle = all.reduce((sum, p) => [sum[0] + p[0] / all.length, sum[1] + p[1] / all.length, sum[2] + p[2] / all.length], [0, 0, 0])
    this.polygon(a, middle).polygon(b, middle)
    a.forEach((p, i) => {
      const next = (i + 1) % a.length
      this.polygon([a[i], a[next], b[next], b[i]], middle)
    })
    return this
  }

  get empty() {
    return this.index.length === 0
  }

  build() {
    if (this.empty) return null
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3))
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(this.normals), 3))
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array((this.positions.length / 3) * 2), 2))
    geometry.setIndex(new BufferAttribute(new Uint32Array(this.index), 1))
    return geometry
  }
}

const joined = (list) => mergeGeometries(list.filter(Boolean))

// ---- the steps
// is this block of the stair a flat landing (not a step)? Landings are the parts with no heading that are plain rectangles
const sameBox = (block, part) => ['x0', 'y0', 'x1', 'y1'].every((key) => Math.abs(block[key] - part[key]) < EPS)

// a thin beam under each long side of a flight, hanging from the steps: a row of trapezoids, one under each step, the top of each flat against
// its slab and the bottom running straight up the flight (so, from the side, the beam is a straight sloped board with a saw-tooth top)
function stringers(faces, part) {
  const heading = stairHeading(part.heading)
  const alongX = heading.x !== 0
  const sign = (alongX ? heading.x : heading.y) > 0 ? 1 : -1
  const foot = alongX ? (sign > 0 ? part.x0 : part.x1) : sign > 0 ? part.y0 : part.y1
  const length = alongX ? part.x1 - part.x0 : part.y1 - part.y0
  const [across0, across1] = alongX ? [part.y0, part.y1] : [part.x0, part.x1]
  const tread = length / part.steps
  const risen = Math.round(part.from * STAIR_STEPS)
  const floor = part.from === 0 ? 0 : part.from * STOREY_HEIGHT - STAIR_DETAIL.landingSlab
  const { slab, stringer, stringerDrop } = STAIR_DETAIL
  const at = (d, y, c) => (alongX ? [foot + sign * d, y, c] : [c, y, foot + sign * d])
  ;[
    [across0, across0 + stringer],
    [across1 - stringer, across1],
  ].forEach(([c0, c1]) => {
    for (let i = 0; i < part.steps; i++) {
      const d0 = i * tread
      const d1 = (i + 1) * tread
      const under = (risen + i + 1) * STAIR_RISER - slab // the underside of this step's slab
      const toe = Math.max(under - STAIR_RISER - stringerDrop, floor) // the beam's lowest edge, at the front of the step (not below the floor)
      const profile = [
        [d0, under],
        [d1, under],
        [d1, under - stringerDrop],
        [d0, toe],
      ]
      faces.prism(
        profile.map(([d, y]) => at(d, y, c0)),
        profile.map(([d, y]) => at(d, y, c1))
      )
    }
  })
}

// The steps as one geometry. Solid steps are blocks from the floor up to each tread, as they have always been. Open steps are slabs.
export function stairBodyGeometry(stair) {
  const blocks = stairSteps(stair)
  const open = stairRisers(stair) === 'open'
  if (!open) {
    return withMetreUVs(joined(blocks.map(({ x0, y0, x1, y1, top, poly }) => (poly ? prismAt(poly, top) : boxAt({ x: (x0 + x1) / 2, y: top / 2, z: (y0 + y1) / 2, w: x1 - x0, h: top, d: y1 - y0 })))))
  }
  const parts = stairParts(stair)
  const landings = parts.filter((part) => !part.heading && !part.kind)
  const { slab, landingSlab, post } = STAIR_DETAIL
  const pieces = []
  blocks.forEach((block) => {
    const { x0, y0, x1, y1, top, poly } = block
    if (poly) {
      const thick = Math.min(slab, top)
      pieces.push(prismAt(poly, thick).translate(0, top - thick, 0))
      return
    }
    const isLanding = landings.some((landing) => sameBox(block, landing))
    const thick = Math.min(isLanding ? landingSlab : slab, top)
    pieces.push(boxAt({ x: (x0 + x1) / 2, y: top - thick / 2, z: (y0 + y1) / 2, w: x1 - x0, h: thick, d: y1 - y0 }))
    if (isLanding && top - thick > EPS) {
      // a landing floats on a post at each corner
      const inset = post / 2 + 0.02
      ;[
        [x0 + inset, y0 + inset],
        [x1 - inset, y0 + inset],
        [x1 - inset, y1 - inset],
        [x0 + inset, y1 - inset],
      ].forEach(([px, pz]) => pieces.push(boxAt({ x: px, y: (top - thick) / 2, z: pz, w: post, h: top - thick, d: post })))
    }
  })
  const faces = new Faces()
  parts.filter((part) => part.heading && !part.kind).forEach((flight) => stringers(faces, flight))
  return withMetreUVs(joined([...pieces, faces.build()]))
}

// ---- the railing
// a thin square bar of `size` along one of the stair's rail lines (they follow the slope of the flight)
function barGeometry(rail, size) {
  const dx = rail.bx - rail.ax
  const dy = rail.by - rail.ay
  const dz = rail.bz - rail.az
  const run = Math.hypot(dx, dz)
  const geometry = new BoxGeometry(size, size, Math.hypot(run, dy))
  const turned = new Quaternion().setFromEuler(new Euler(-Math.atan2(dy, run), Math.atan2(dx, dz), 0, 'YXZ'))
  const middle = new Vector3((rail.ax + rail.bx) / 2, (rail.ay + rail.by) / 2, (rail.az + rail.bz) / 2)
  return geometry.applyMatrix4(new Matrix4().compose(middle, turned, new Vector3(1, 1, 1)))
}

// the flat panel under a rail line, from the rail down to the steps
function panelFaces(faces, rail, height) {
  faces.polygon([
    [rail.ax, rail.ay, rail.az],
    [rail.bx, rail.by, rail.bz],
    [rail.bx, rail.by - height, rail.bz],
    [rail.ax, rail.ay - height, rail.az],
  ])
}

// a wall `thickness` thick and `height` high under a rail line, the line along the middle of its top
function wallFaces(faces, rail, height, thickness) {
  const run = Math.hypot(rail.bx - rail.ax, rail.bz - rail.az)
  if (run < EPS) return
  const px = (-(rail.bz - rail.az) / run) * (thickness / 2)
  const pz = ((rail.bx - rail.ax) / run) * (thickness / 2)
  const end = (x, y, z) => [
    [x + px, y, z + pz],
    [x - px, y, z - pz],
    [x - px, y - height, z - pz],
    [x + px, y - height, z + pz],
  ]
  faces.prism(end(rail.ax, rail.ay, rail.az), end(rail.bx, rail.by, rail.bz))
}

// What runs along a stair's open sides, as geometries: `bars` (thin bars, in the rail colour), `glass` (panels to be drawn see-through) and
// `wall` (a solid balustrade, in the stair's finish). Each is null when the railing has none of that.
export function stairRailGeometry(stair) {
  const kind = stairRail(stair)
  const none = { bars: null, glass: null, wall: null }
  if (kind === 'none') return none
  const rails = stairRails(stair)
  if (rails.length === 0) return none
  const { bar, glassBar, wall, wallHeight } = STAIR_DETAIL
  if (kind === 'bar') return { ...none, bars: joined(rails.map((rail) => barGeometry(rail, bar))) }
  if (kind === 'glass') {
    const panels = new Faces()
    rails.forEach((rail) => panelFaces(panels, rail, wallHeight))
    return { ...none, glass: panels.build(), bars: joined(rails.map((rail) => barGeometry(rail, glassBar))) }
  }
  const walls = new Faces()
  rails.forEach((rail) => wallFaces(walls, rail, wallHeight, wall))
  return { ...none, wall: withMetreUVs(walls.build()) }
}
