import { describe, expect, it } from 'vitest'
import { holdSoftGeometry, sharedSoftGeometry, softBoxData, softBoxGeometry, softGeometriesMade } from './softGeometry'

const vertex = (data, i) => [data.positions[i * 3], data.positions[i * 3 + 1], data.positions[i * 3 + 2]]
const bounds = (data) => {
  const lo = [Infinity, Infinity, Infinity]
  const hi = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < data.positions.length / 3; i++) {
    vertex(data, i).forEach((v, a) => {
      lo[a] = Math.min(lo[a], v)
      hi[a] = Math.max(hi[a], v)
    })
  }
  return { lo, hi }
}

describe('softBoxData', () => {
  it('fills the box it is given (the corners are rounded off, the faces reach the sides)', () => {
    const { lo, hi } = bounds(softBoxData([1, 0.4, 0.6], { radius: 0.05 }))
    lo.forEach((v, a) => expect(v).toBeCloseTo(-[1, 0.4, 0.6][a] / 2, 3))
    hi.forEach((v, a) => expect(v).toBeCloseTo([1, 0.4, 0.6][a] / 2, 3))
  })

  it('has unit normals', () => {
    const data = softBoxData([0.6, 0.2, 0.5], { radius: 0.05, puff: 0.03 })
    for (let i = 0; i < data.normals.length / 3; i++) expect(Math.hypot(data.normals[i * 3], data.normals[i * 3 + 1], data.normals[i * 3 + 2])).toBeCloseTo(1, 5)
  })

  it('winds every triangle so it faces outward, along the normals it carries', () => {
    const data = softBoxData([0.8, 0.3, 0.5], { radius: 0.06, puff: [0.01, 0.03, 0.01] })
    let wrong = 0
    for (let t = 0; t < data.indices.length; t += 3) {
      const [a, b, c] = [data.indices[t], data.indices[t + 1], data.indices[t + 2]].map((i) => vertex(data, i))
      const u = b.map((v, k) => v - a[k])
      const w = c.map((v, k) => v - a[k])
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]
      if (Math.hypot(...n) < 1e-12) continue // (a sliver)
      const carried = [data.indices[t], data.indices[t + 1], data.indices[t + 2]].map((i) => [data.normals[i * 3], data.normals[i * 3 + 1], data.normals[i * 3 + 2]])
      const mean = [0, 1, 2].map((k) => (carried[0][k] + carried[1][k] + carried[2][k]) / 3)
      if (n[0] * mean[0] + n[1] * mean[1] + n[2] * mean[2] <= 0) wrong++
    }
    expect(wrong).toBe(0)
  })

  it('puffs the top of a cushion up in the middle and not at the rim', () => {
    const flat = softBoxData([0.6, 0.2, 0.5], { radius: 0.05 })
    const puffed = softBoxData([0.6, 0.2, 0.5], { radius: 0.05, puff: [0, 0.04, 0] })
    expect(bounds(puffed).hi[1]).toBeCloseTo(bounds(flat).hi[1] + 0.04, 3)
    expect(bounds(puffed).lo[1]).toBeCloseTo(bounds(flat).lo[1] - 0.04, 3)
    expect(bounds(puffed).hi[0]).toBeCloseTo(bounds(flat).hi[0], 3) // (it is only the faces that look up and down that bulge)
  })

  it('stays a sensible shape for a radius larger than the piece allows, and for none at all', () => {
    expect(() => softBoxData([0.3, 0.05, 0.3], { radius: 0.5 })).not.toThrow()
    const sharp = bounds(softBoxData([0.3, 0.1, 0.3], { radius: 0 }))
    expect(sharp.hi[1]).toBeCloseTo(0.05, 5)
  })

  it('measures its picture in metres, so a big mattress and a small cushion get the same cloth', () => {
    const data = softBoxData([1.0, 0.2, 2.0], { radius: 0.04, tile: 0.5 })
    let maxU = 0
    for (let i = 0; i < data.uvs.length; i += 2) maxU = Math.max(maxU, Math.abs(data.uvs[i]), Math.abs(data.uvs[i + 1]))
    expect(maxU).toBeCloseTo(1 / 0.5, 5) // (half of the longest side, 1 m, over 0.5 m a picture)
  })

  it('keeps a cushion to a few hundred triangles', () => {
    expect(softBoxData([0.8, 0.2, 0.6], { radius: 0.05 }).indices.length / 3).toBeLessThan(2500)
  })
})

describe('a round soft part', () => {
  const round = (size, extra = {}) => softBoxData(size, { radius: 0.06, round: true, ...extra })
  it('fills its round footprint and its height', () => {
    const { lo, hi } = bounds(round([0.5, 0.4, 0.5], { puff: 0 }))
    expect(hi[0]).toBeCloseTo(0.25, 2)
    expect(lo[0]).toBeCloseTo(-0.25, 2)
    expect(hi[1]).toBeCloseTo(0.2, 3)
    expect(lo[1]).toBeCloseTo(-0.2, 3)
  })
  it('is an oval when the piece is wider than deep', () => {
    const { hi } = bounds(round([0.8, 0.2, 0.5]))
    expect(hi[0]).toBeCloseTo(0.4, 2)
    expect(hi[2]).toBeCloseTo(0.25, 2)
  })
  it('has unit normals, and faces outward', () => {
    const data = round([0.5, 0.4, 0.5], { puff: 0.02 })
    let wrong = 0
    for (let i = 0; i < data.normals.length / 3; i++) expect(Math.hypot(data.normals[i * 3], data.normals[i * 3 + 1], data.normals[i * 3 + 2])).toBeCloseTo(1, 5)
    for (let t = 0; t < data.indices.length; t += 3) {
      const [a, b, c] = [data.indices[t], data.indices[t + 1], data.indices[t + 2]].map((i) => vertex(data, i))
      const u = b.map((v, k) => v - a[k])
      const w = c.map((v, k) => v - a[k])
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]
      if (Math.hypot(...n) < 1e-12) continue
      const id = data.indices[t]
      if (n[0] * data.normals[id * 3] + n[1] * data.normals[id * 3 + 1] + n[2] * data.normals[id * 3 + 2] <= 0) wrong++
    }
    expect(wrong).toBe(0)
  })
  it('stays light', () => {
    expect(round([0.5, 0.4, 0.5]).indices.length / 3).toBeLessThan(4000)
  })
})

describe('softBoxGeometry and the shared shapes', () => {
  it('is a three.js geometry with its bounds worked out', () => {
    const geometry = softBoxGeometry([0.5, 0.2, 0.5], { radius: 0.04 })
    expect(geometry.boundingBox.max.x).toBeCloseTo(0.25, 3)
    expect(geometry.getAttribute('position').count).toBeGreaterThan(100)
  })

  it('shares one shape between parts with the same numbers, and frees it when the last lets go', () => {
    const before = softGeometriesMade()
    const a = sharedSoftGeometry([0.5, 0.2, 0.5], { radius: 0.04, puff: 0.01 })
    const b = sharedSoftGeometry([0.5, 0.2, 0.5], { radius: 0.04, puff: 0.01 })
    expect(a.geometry).toBe(b.geometry)
    expect(softGeometriesMade()).toBe(before + 1)
    const releaseA = holdSoftGeometry(a.key, a.geometry)
    const releaseB = holdSoftGeometry(b.key, b.geometry)
    releaseA()
    expect(softGeometriesMade()).toBe(before + 1)
    releaseB()
    releaseB() // (letting go twice is harmless)
    expect(softGeometriesMade()).toBe(before)
  })
})
