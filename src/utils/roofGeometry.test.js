import { describe, expect, it } from 'vitest'
import { PARAPET_HEIGHT, ROOF_COLORS } from '../constants/roof'
import { STOREY_HEIGHT, WALL_HEIGHT } from '../constants/levels'
import { roofBottom, roofGeometry, roofTop } from './roofGeometry'
import { roofPlan } from './roofPlan'

const room = (extra = {}) => ({ id: 1, x: 0, y: 0, width: 4, height: 3, wallThickness: 0.2, wallColor: '#f5f0eb', ...extra })
const boxOf = (geometry) => {
  geometry.computeBoundingBox()
  return geometry.boundingBox
}

describe('where the roof sits', () => {
  it('is on top of each floor\'s walls: its underside where they end, its top just under the next floor\'s floor', () => {
    expect(roofBottom(0)).toBe(WALL_HEIGHT)
    expect(roofTop(0)).toBeCloseTo(STOREY_HEIGHT - 0.003, 9)
    expect(roofBottom(1)).toBeCloseTo(STOREY_HEIGHT + WALL_HEIGHT, 9)
    expect(roofTop(1)).toBeCloseTo(2 * STOREY_HEIGHT - 0.003, 9)
  })
})

describe('roofGeometry', () => {
  it('is nothing for no roof', () => {
    expect(roofGeometry([], 'roof')).toEqual({ surface: null, edges: [] })
  })

  it('makes the surface one flat geometry just above the slab, facing up', () => {
    const { surface } = roofGeometry(roofPlan([room()]), 'terrace')
    const normals = surface.attributes.normal
    for (let i = 0; i < normals.count; i++) expect([normals.getX(i), normals.getY(i), normals.getZ(i)]).toEqual([0, 1, 0])
    const box = boxOf(surface)
    expect(box.min.y).toBeCloseTo(roofTop(0) + 0.006, 5)
    expect(box.max.y).toBeCloseTo(roofTop(0) + 0.006, 5)
    expect(box.min.x).toBeCloseTo(-0.1, 5) // (as wide as the walls are)
    expect(box.max.x).toBeCloseTo(4.1, 5)
  })

  it('draws every triangle of the surface seen from above (counter-clockwise from above), so it is not culled', () => {
    const { surface } = roofGeometry(roofPlan([room({ shape: 'L', notchWidth: 2, notchHeight: 1 }), room({ id: 2, x: 4, rotation: 20 })]), 'roof')
    const p = surface.attributes.position
    const index = surface.index.array
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [index[t], index[t + 1], index[t + 2]]
      const ux = p.getX(b) - p.getX(a)
      const uz = p.getZ(b) - p.getZ(a)
      const vx = p.getX(c) - p.getX(a)
      const vz = p.getZ(c) - p.getZ(a)
      expect(uz * vx - ux * vz).toBeGreaterThan(0) // the normal's up component
    }
  })

  it('builds the edge wall from the top of the walls up to the parapet, tall on a terrace and low on a roof', () => {
    const plan = roofPlan([room()])
    const terrace = roofGeometry(plan, 'terrace').edges
    const roof = roofGeometry(plan, 'roof').edges
    expect(terrace).toHaveLength(1)
    const t = boxOf(terrace[0].geometry)
    const r = boxOf(roof[0].geometry)
    expect(t.min.y).toBeCloseTo(roofBottom(0), 5)
    expect(t.max.y).toBeCloseTo(roofTop(0) + PARAPET_HEIGHT.terrace, 5)
    expect(r.max.y).toBeCloseTo(roofTop(0) + PARAPET_HEIGHT.roof, 5)
  })

  it('stands the upper floors\' roofs on their own walls', () => {
    const { edges } = roofGeometry(roofPlan([room(), room({ id: 2, level: 1 })]), 'roof')
    expect(boxOf(edges[0].geometry).min.y).toBeCloseTo(roofBottom(1), 5)
  })

  it('joins the edge wall into one geometry for each colour it is painted', () => {
    const plan = roofPlan([room(), room({ id: 2, x: 4, wallColor: '#aabbcc' }), room({ id: 3, x: 8, wallColor: undefined })])
    const { edges } = roofGeometry(plan, 'roof')
    expect(new Set(edges.map((edge) => edge.color))).toEqual(new Set(['#f5f0eb', '#aabbcc', ROOF_COLORS.parapet]))
    expect(edges).toHaveLength(3)
  })

  it('stays small however many rooms: a few geometries for the whole house', () => {
    const rooms = Array.from({ length: 14 }, (_, i) => room({ id: i + 1, x: (i % 5) * 4, y: Math.floor(i / 5) * 3 }))
    const { surface, edges } = roofGeometry(roofPlan(rooms), 'terrace')
    expect(surface).not.toBeNull()
    expect(edges.length).toBe(1)
  })
})
