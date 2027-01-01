// Soft shapes for upholstered furniture: a box with rounded edges and a gently puffed surface (a seat cushion, a mattress, a pillow, a
// padded arm), so a sofa is not a stack of hard blocks. Framework-free apart from the BufferGeometry it is wrapped in, so the
// numbers can be tested without a browser.
//
// The shape is a box of `size` metres with every edge and corner rounded by `radius`, then pushed outward by `puff` (metres) on each face,
// most in the middle and nothing at the rim: { x, y, z } is how far the faces that look along x, y and z bulge. Each face is its own grid
// of points, thick where the surface curves (so the rounding is smooth) and thin on the flat; the normals are worked out from the surface
// itself, so light runs smoothly over the puff and across the edges, with no visible seam where two faces meet.
//
// UVs are in metres on each face (the two coordinates along it, divided by `tile`), so a woven texture keeps the same size on a big mattress
// and a small cushion.
import { BufferAttribute, BufferGeometry } from 'three'

const ROUND_STEPS = 3 // segments on each half of a rounded edge (two halves make a quarter turn)
const FLAT_STEPS = 6 // segments across the flat middle of a face, more for a long one
const FLAT_PER_METRE = 5
const EPS = 1e-3

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const AXES = [0, 1, 2]

// the positions along one axis of half-length `half` where a face has points: thick through the two rounded bands, thin across the flat
function ticks(half, radius) {
  const steps = Math.max(2, Math.min(24, Math.ceil(2 * (half - radius) * FLAT_PER_METRE)), radius > 0 ? FLAT_STEPS : 2)
  const band = []
  for (let k = ROUND_STEPS; k >= 0; k--) band.push(radius * Math.tan((k / ROUND_STEPS) * (Math.PI / 4))) // (equal steps of angle round the edge)
  const inner = half - radius
  const flat = []
  for (let i = 1; i < steps; i++) flat.push(-inner + (2 * inner * i) / steps)
  const low = band.map((t) => -inner - t) // from the rim in to where the flat starts
  const high = band.slice().reverse().map((t) => inner + t)
  return [...low, ...flat, ...high]
}

// The point of the surface that the box-surface point `p` goes to: the rounded box, then the puff. p[axis] = ±half on the face it is on.
function surfacePoint(p, half, radius, puff) {
  const out = [0, 0, 0]
  const normal = [0, 0, 0]
  let length = 0
  const inner = half.map((h) => Math.max(0, h - radius))
  const offset = AXES.map((a) => p[a] - clamp(p[a], -inner[a], inner[a]))
  length = Math.hypot(...offset)
  AXES.forEach((a) => {
    const n = length > 1e-9 ? offset[a] / length : 0
    normal[a] = n
    out[a] = clamp(p[a], -inner[a], inner[a]) + n * radius
  })
  // the puff: each face bulges along its own axis, most at its middle
  AXES.forEach((a) => {
    if (!puff[a]) return
    let weight = Math.abs(normal[a]) ** 2
    AXES.forEach((b) => {
      if (b === a) return
      const u = clamp(p[b] / half[b], -1, 1)
      weight *= 1 - u * u
    })
    out[a] += Math.sign(normal[a]) * puff[a] * weight
  })
  return { point: out, normal }
}

// The geometry's arrays: { positions, normals, uvs, indices }. `size` is [width, height, depth] in metres. The shape is centred on the
// origin. `radius` is clamped so it never exceeds half the thinnest side.
export function softBoxData(size, { radius = 0.04, puff = [0, 0, 0], tile = 0.3 } = {}) {
  const half = size.map((s) => Math.max(s, 0.01) / 2)
  const r = clamp(radius, 0, Math.min(...half) * 0.98)
  const bulge = Array.isArray(puff) ? puff : [puff, puff, puff]
  const positions = []
  const normals = []
  const uvs = []
  const indices = []
  const axisTicks = half.map((h) => ticks(h, r))

  const evaluate = (p) => surfacePoint(p, half, r, bulge)
  // a face: the axis it looks along and which way (+1/-1); its grid runs over the other two axes
  AXES.forEach((axis) => {
    ;[-1, 1].forEach((sign) => {
      const [b, c] = AXES.filter((a) => a !== axis)
      const base = positions.length / 3
      const tb = axisTicks[b]
      const tc = axisTicks[c]
      const at = (ib, ic) => {
        const p = [0, 0, 0]
        p[axis] = sign * half[axis]
        p[b] = tb[ib]
        p[c] = tc[ic]
        return p
      }
      // the outward direction the face looks, to turn the normal's sign right
      const outward = [0, 0, 0]
      outward[axis] = sign
      tb.forEach((_, ib) =>
        tc.forEach((__, ic) => {
          const p = at(ib, ic)
          const { point, normal } = evaluate(p)
          // the normal from the surface's own slope: the cross product of how it moves along the face's two directions
          const step = (d, amount) => {
            const q = p.slice()
            q[d] += amount
            return evaluate(q).point
          }
          const db = step(b, EPS).map((v, i) => v - step(b, -EPS)[i])
          const dc = step(c, EPS).map((v, i) => v - step(c, -EPS)[i])
          let n = [db[1] * dc[2] - db[2] * dc[1], db[2] * dc[0] - db[0] * dc[2], db[0] * dc[1] - db[1] * dc[0]]
          const len = Math.hypot(...n) || 1
          n = n.map((v) => v / len)
          if (n[0] * normal[0] + n[1] * normal[1] + n[2] * normal[2] < 0) n = n.map((v) => -v)
          positions.push(...point)
          normals.push(...n)
          uvs.push(p[b] / tile, p[c] / tile)
        })
      )
      // two triangles a cell, wound so the face looks outward: the winding follows from (b, c, axis) being a right-handed turn or not
      const cyclic = (b + 1) % 3 === c // (b, c, axis) in order round x, y, z
      const rightHanded = cyclic !== sign > 0
      for (let ib = 0; ib < tb.length - 1; ib++) {
        for (let ic = 0; ic < tc.length - 1; ic++) {
          const a0 = base + ib * tc.length + ic
          const a1 = a0 + 1
          const a2 = a0 + tc.length
          const a3 = a2 + 1
          if (rightHanded) indices.push(a0, a1, a2, a1, a3, a2)
          else indices.push(a0, a2, a1, a1, a2, a3)
        }
      }
    })
  })
  return { positions: new Float32Array(positions), normals: new Float32Array(normals), uvs: new Float32Array(uvs), indices: new Uint32Array(indices) }
}

// the same, as a three.js geometry
export function softBoxGeometry(size, options) {
  const { positions, normals, uvs, indices } = softBoxData(size, options)
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new BufferAttribute(normals, 3))
  geometry.setAttribute('uv', new BufferAttribute(uvs, 2))
  geometry.setIndex(new BufferAttribute(indices, 1))
  geometry.computeBoundingSphere()
  geometry.computeBoundingBox()
  return geometry
}

// ---- shared, counted geometries: a piece resized a hair at a time would otherwise leave one behind at every step

const shared = new Map() // key -> { geometry, holders }
const keyOf = (size, { radius = 0.04, puff = [0, 0, 0], tile = 0.3 } = {}) => {
  const p = Array.isArray(puff) ? puff : [puff, puff, puff]
  return [...size, radius, ...p, tile].map((v) => Math.round(v * 1000) / 1000).join('|')
}

// the geometry for this shape (made the first time it is asked for, then shared by every part with the same numbers) and its key
export function sharedSoftGeometry(size, options) {
  const key = keyOf(size, options)
  if (!shared.has(key)) shared.set(key, { geometry: softBoxGeometry(size, options), holders: 0 })
  return { key, geometry: shared.get(key).geometry }
}

// a part starts using a geometry; returns what it calls when it stops (the last one to stop frees it)
export function holdSoftGeometry(key, geometry) {
  let entry = shared.get(key)
  if (!entry) {
    entry = { geometry, holders: 0 }
    shared.set(key, entry)
  }
  entry.holders += 1
  let held = true
  return () => {
    if (!held) return
    held = false
    entry.holders -= 1
    if (entry.holders <= 0) {
      entry.geometry.dispose()
      if (shared.get(key) === entry) shared.delete(key)
    }
  }
}

// how many shapes are alive (for testing and measuring)
export const softGeometriesMade = () => shared.size
