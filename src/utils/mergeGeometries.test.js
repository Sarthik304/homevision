import { describe, expect, it } from 'vitest'
import { BoxGeometry, PlaneGeometry } from 'three'
import { boxAt, boxesToGeometry, mergeGeometries } from './mergeGeometries'

describe('mergeGeometries', () => {
  it('has nothing to make from an empty list', () => {
    expect(mergeGeometries([])).toBeNull()
    expect(boxesToGeometry([])).toBeNull()
  })

  it('joins boxes into one geometry that holds every box', () => {
    const merged = boxesToGeometry([
      { x: 0, y: 0, z: 0, w: 1, h: 1, d: 1 },
      { x: 5, y: 2, z: -3, w: 2, h: 4, d: 1 },
    ])
    expect(merged.attributes.position.count).toBe(2 * 24)
    expect(merged.index.count).toBe(2 * 36)
    merged.computeBoundingBox()
    expect(merged.boundingBox.min.toArray()).toEqual([-0.5, -0.5, -3.5])
    expect(merged.boundingBox.max.toArray()).toEqual([6, 4, 0.5])
  })

  it('keeps every triangle pointing at real vertices', () => {
    const merged = boxesToGeometry([
      { x: 0, y: 0, z: 0, w: 1, h: 1, d: 1 },
      { x: 3, y: 0, z: 0, w: 1, h: 1, d: 1 },
      { x: 6, y: 0, z: 0, w: 1, h: 1, d: 1 },
    ])
    const biggest = Math.max(...merged.index.array)
    expect(biggest).toBe(merged.attributes.position.count - 1)
    expect(Math.min(...merged.index.array)).toBe(0)
  })

  it('keeps the surface normals, so lighting is unchanged', () => {
    const lone = new BoxGeometry(1, 1, 1)
    const expected = Array.from(lone.attributes.normal.array)
    const [merged] = [boxesToGeometry([{ x: 4, y: 4, z: 4, w: 1, h: 1, d: 1 }])]
    expect(Array.from(merged.attributes.normal.array)).toEqual(expected)
  })

  it('can join other plain shapes too, such as the floor shadow strips', () => {
    const merged = mergeGeometries([new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new PlaneGeometry(2, 1).translate(4, 0, 0)])
    expect(merged.attributes.position.count).toBe(8)
    expect(merged.index.count).toBe(12)
    expect(merged.attributes.uv.count).toBe(8)
  })
})

describe('boxAt with a slanted end', () => {
  // a wall piece 4 long, 3 high and 0.2 deep, whose room-facing (+z) face runs from 0.3 to 3.6 along it, centred at x = 0
  const slanted = () => boxAt({ x: 0, y: 1.5, z: 0, w: 4, h: 3, d: 0.2, face: [-1.7, 1.6] })
  const corners = (geometry, side) => {
    const p = geometry.attributes.position
    const xs = new Set()
    for (let i = 0; i < p.count; i++) if (Math.sign(p.getZ(i)) === side) xs.add(+p.getX(i).toFixed(6))
    return [...xs].sort((a, b) => a - b)
  }

  it('is an ordinary box when it has no slant', () => {
    expect(Array.from(boxAt({ x: 0, y: 0, z: 0, w: 4, h: 1, d: 1 }).attributes.position.array)).toEqual(Array.from(new BoxGeometry(4, 1, 1).attributes.position.array))
  })

  it('keeps the outer face the full length and shortens the room-facing one by the slant', () => {
    expect(corners(slanted(), -1)).toEqual([-2, 2])
    expect(corners(slanted(), 1)).toEqual([-1.7, 1.6])
  })

  it('stays the same height and depth', () => {
    const geometry = slanted()
    geometry.computeBoundingBox()
    expect(geometry.boundingBox.min.y).toBeCloseTo(0, 6)
    expect(geometry.boundingBox.max.y).toBeCloseTo(3, 6)
    expect(geometry.boundingBox.min.z).toBeCloseTo(-0.1, 6)
    expect(geometry.boundingBox.max.z).toBeCloseTo(0.1, 6)
  })

  it('tilts the normals of the slanted ends to match, and leaves every normal a unit vector', () => {
    const geometry = slanted()
    const normals = geometry.attributes.normal
    const position = geometry.attributes.position
    let tilted = 0
    for (let i = 0; i < normals.count; i++) {
      expect(Math.hypot(normals.getX(i), normals.getY(i), normals.getZ(i))).toBeCloseTo(1, 6)
      // vertices on the start end (x about -2 or -1.7): its normal leans along z as well as -x
      if (position.getX(i) < -1.6 && normals.getX(i) < -0.5 && Math.abs(normals.getZ(i)) > 0.1) tilted++
    }
    expect(tilted).toBeGreaterThan(0)
  })

  it('joins with other boxes like any other', () => {
    const merged = boxesToGeometry([{ x: 0, y: 1, z: 0, w: 1, h: 2, d: 0.2 }, { x: 5, y: 1.5, z: 0, w: 4, h: 3, d: 0.2, face: [-1.7, 1.6] }])
    expect(merged.attributes.position.count).toBe(48)
    expect(Number.isNaN(merged.attributes.normal.array.find(Number.isNaN))).toBe(false)
  })

  it('survives a face squeezed to a point, with no broken normals', () => {
    const point = boxAt({ x: 0, y: 1, z: 0, w: 1, h: 2, d: 0.2, face: [0.1, 0.1] })
    expect(Array.from(point.attributes.normal.array).every(Number.isFinite)).toBe(true)
  })
})

