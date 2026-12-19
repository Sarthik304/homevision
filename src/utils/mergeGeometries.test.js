import { describe, expect, it } from 'vitest'
import { BoxGeometry, PlaneGeometry } from 'three'
import { boxesToGeometry, mergeGeometries } from './mergeGeometries'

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
