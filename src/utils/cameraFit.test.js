import { describe, expect, it } from 'vitest'
import { fitCameraToBox } from './cameraFit'

const HOUSE = { width: 13, depth: 8, height: 3 }
const VIEW = { fovDegrees: 50, aspect: 16 / 9 }

// projects a world point onto the screen the way the camera does: -1…1 on each axis means "just inside"
function toScreen(point, { position, target }, { fovDegrees, aspect }) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const unit = (v) => v.map((n) => n / Math.hypot(...v))
  const forward = unit(sub(target, position))
  const right = unit(cross(forward, [0, 1, 0]))
  const up = cross(right, forward)
  const rel = sub(point, position)
  const depth = dot(rel, forward)
  const tanV = Math.tan((fovDegrees * Math.PI) / 360)
  return { x: dot(rel, right) / depth / (tanV * aspect), y: dot(rel, up) / depth / tanV }
}

function corners({ width, depth, height }) {
  return [-1, 1].flatMap((sx) => [-1, 1].flatMap((sy) => [-1, 1].map((sz) => [(sx * width) / 2, (sy * height) / 2 + height / 2, (sz * depth) / 2])))
}

function extent(house, view, options) {
  const fit = fitCameraToBox(house, { ...view, ...options })
  const points = corners(house).map((c) => toScreen(c, fit, view))
  return Math.max(...points.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y))))
}

describe('fitCameraToBox', () => {
  it('looks at the middle of the house from a corner, above', () => {
    const { position, target } = fitCameraToBox(HOUSE, VIEW)
    expect(target).toEqual([0, 1.5, 0])
    expect(position[0]).toBeGreaterThan(0)
    expect(position[1]).toBeGreaterThan(target[1])
    expect(position[2]).toBeGreaterThan(0)
  })

  it('keeps every corner of the house on screen, with the house nearly touching the edge', () => {
    const reach = extent(HOUSE, VIEW, { margin: 1 })
    expect(reach).toBeLessThanOrEqual(1.0001)
    expect(reach).toBeGreaterThan(0.97) // as close as it can get — no wasted space
  })

  it('leaves a margin around the house when asked', () => {
    expect(extent(HOUSE, VIEW, { margin: 1.2 })).toBeCloseTo(1 / 1.2, 1)
  })

  it('stands further back for a tall phone screen than a wide laptop one', () => {
    const wide = fitCameraToBox(HOUSE, { fovDegrees: 50, aspect: 16 / 9 }).distance
    const tall = fitCameraToBox(HOUSE, { fovDegrees: 50, aspect: 9 / 19 }).distance
    expect(tall).toBeGreaterThan(wide)
  })

  it('still fits the house on a tall screen', () => {
    expect(extent(HOUSE, { fovDegrees: 50, aspect: 9 / 19 }, { margin: 1 })).toBeLessThanOrEqual(1.0001)
  })

  it('stands closer to a smaller house', () => {
    const small = fitCameraToBox({ width: 5, depth: 4, height: 3 }, VIEW).distance
    const big = fitCameraToBox({ width: 40, depth: 30, height: 3 }, VIEW).distance
    expect(small).toBeLessThan(big)
  })
})
