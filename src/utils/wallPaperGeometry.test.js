import { describe, expect, it } from 'vitest'
import { PlaneGeometry } from 'three'
import { boxesToGeometry } from './mergeGeometries'
import { paperUVs, patternHeight, splitFace } from './wallPaperGeometry'

// A 4 m wall, 2.7 m high, 0.1 m of it toward +z, with a door in the middle (1 m wide, 2.1 m high): the stretch on either side and the one above the door.
const HEIGHT = 2.7
const boxes = () => [
  { x: -1.25, y: HEIGHT / 2, z: 0.05, w: 1.5, h: HEIGHT, d: 0.1 },
  { x: 1.25, y: HEIGHT / 2, z: 0.05, w: 1.5, h: HEIGHT, d: 0.1 },
  { x: 0, y: 2.1 + (HEIGHT - 2.1) / 2, z: 0.05, w: 1, h: HEIGHT - 2.1, d: 0.1 },
]

const corners = (geometry) => Array.from({ length: geometry.attributes.position.count }, (_, i) => ({
  x: geometry.attributes.position.getX(i),
  y: geometry.attributes.position.getY(i),
  z: geometry.attributes.position.getZ(i),
  u: geometry.attributes.uv.getX(i),
  v: geometry.attributes.uv.getY(i),
  nz: geometry.attributes.normal.getZ(i),
}))
const at = (list, x, y) => list.find((c) => Math.abs(c.x - x) < 1e-6 && Math.abs(c.y - y) < 1e-6)

describe('cutting the papered face out of a wall', () => {
  it('takes the triangles that look toward the face, and leaves every other one in the rest', () => {
    const whole = boxesToGeometry(boxes())
    const { face, rest } = splitFace(whole, 1)
    expect(face.index.count / 3).toBe(3 * 2) // (one big face on each of the three boxes)
    expect(rest.index.count / 3).toBe(3 * 5 * 2) // (the other five faces of each)
    expect(whole.index.count).toBe(face.index.count + rest.index.count)
    corners(face).forEach((c) => expect(c.nz).toBe(1))
    expect(corners(rest).some((c) => c.nz === 1)).toBe(false) // (no faces on the papered side are left to show paint)
    expect(corners(rest).some((c) => c.nz === -1)).toBe(true) // (the other face keeps its paint)
  })

  it('takes the other face when asked for the other way round', () => {
    const { face } = splitFace(boxesToGeometry(boxes()), -1)
    expect(face.index.count / 3).toBe(6)
    corners(face).forEach((c) => expect(c.nz).toBe(-1))
  })

  it('gives null for a part that is empty', () => {
    const plane = new PlaneGeometry(2, 2) // (one face, looking toward +z)
    expect(splitFace(plane, 1).rest).toBeNull()
    expect(splitFace(plane, 1).face.index.count).toBe(6)
    expect(splitFace(plane, -1).face).toBeNull()
  })

  it('does not change the geometry it is given', () => {
    const whole = boxesToGeometry(boxes())
    const before = whole.index.count
    splitFace(whole, 1)
    expect(whole.index.count).toBe(before)
  })
})

describe('where the photo lands on a wallpaper that fills the wall', () => {
  const face = () => splitFace(boxesToGeometry(boxes()), 1).face
  const fill = (geometry = face()) => corners(paperUVs(geometry, { mode: 'fill', height: HEIGHT }))

  it('runs from the left edge to the right edge and from the floor to the top of the wall, one copy of the photo', () => {
    const c = fill()
    expect(at(c, -2, 0).u).toBeCloseTo(0)
    expect(at(c, 2, 0).u).toBeCloseTo(1)
    expect(at(c, -2, 0).v).toBeCloseTo(0)
    expect(at(c, 2, HEIGHT).v).toBeCloseTo(1)
    expect(c.every((p) => p.u >= 0 && p.u <= 1 && p.v >= 0 && p.v <= 1)).toBe(true)
  })

  it('carries on across the door: the stretch beyond it starts where the photo is, not at its beginning, and the stretch above it is on the same picture', () => {
    const c = fill()
    expect(at(c, 0.5, 0).u).toBeCloseTo(2.5 / 4) // (the wall's right-hand stretch starts 2.5 m along)
    expect(at(c, -0.5, 2.1).u).toBeCloseTo(1.5 / 4) // (the lintel is 1.5 m along)
    expect(at(c, -0.5, 2.1).v).toBeCloseTo(2.1 / HEIGHT)
    expect(at(c, 0.5, 2.1).u).toBeCloseTo(2.5 / 4)
  })

  it('measures the wall\'s own height, so a wall cut lower shows the lower part of the photo and does not squash it', () => {
    const lower = splitFace(boxesToGeometry(boxes().map((b) => ({ ...b, y: 0.5, h: 1 }))), 1).face
    const c = fill(lower)
    expect(Math.max(...c.map((p) => p.v))).toBeCloseTo(1 / HEIGHT)
  })

  it('is never mirrored: seen from the other side it still reads left to right', () => {
    const back = splitFace(boxesToGeometry(boxes().map((b) => ({ ...b, z: -0.05 }))), -1).face
    const c = fill(back)
    expect(at(c, 2, 0).u).toBeCloseTo(0) // (the wall's right end, as the camera in front sees it, is on the viewer's left)
    expect(at(c, -2, 0).u).toBeCloseTo(1)
    expect(at(c, 0.5, 0).u).toBeCloseTo(1.5 / 4)
  })

  it('keeps a bit of wall that runs past the face at a corner on the photo\'s edge instead of repeating it', () => {
    const wide = boxesToGeometry([...boxes(), { x: 2.1, y: HEIGHT / 2, z: 0.05, w: 0.2, h: HEIGHT, d: 0.1 }])
    const c = fill(splitFace(wide, 1).face)
    expect(Math.max(...c.map((p) => p.u))).toBeLessThanOrEqual(1)
    expect(Math.min(...c.map((p) => p.u))).toBeGreaterThanOrEqual(0)
  })
})

describe('where the photo lands on a pattern', () => {
  const face = () => splitFace(boxesToGeometry(boxes()), 1).face

  it('is as wide as the size says and as high as the photo\'s proportions make it, starting at the left edge and the floor', () => {
    const c = corners(paperUVs(face(), { mode: 'tile', size: 0.5, aspect: 2, height: HEIGHT }))
    expect(patternHeight(0.5, 2)).toBeCloseTo(0.25)
    expect(at(c, -2, 0).u).toBeCloseTo(0)
    expect(at(c, 2, 0).u).toBeCloseTo(4 / 0.5) // (8 copies along a 4 m wall)
    expect(at(c, -2, HEIGHT).v).toBeCloseTo(HEIGHT / 0.25)
  })

  it('is the same size on a short wall as on a long one, and carries on across the door', () => {
    const c = corners(paperUVs(face(), { mode: 'tile', size: 0.6, aspect: 1, height: HEIGHT }))
    expect(at(c, 0.5, 0).u).toBeCloseTo(2.5 / 0.6)
    expect(at(c, 2, 0).u).toBeCloseTo(4 / 0.6)
  })

  it('does not stop at one copy: the coordinates run past 1', () => {
    const c = corners(paperUVs(face(), { mode: 'tile', size: 0.3, aspect: 1, height: HEIGHT }))
    expect(Math.max(...c.map((p) => p.u))).toBeGreaterThan(10)
    expect(Math.max(...c.map((p) => p.v))).toBeGreaterThan(8)
  })

  it('takes a photo with no known proportions as square', () => {
    expect(patternHeight(0.6, 0)).toBe(0.6)
    expect(patternHeight(0.6, undefined)).toBe(0.6)
  })
})
