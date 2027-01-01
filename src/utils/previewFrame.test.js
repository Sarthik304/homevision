import { describe, expect, it } from 'vitest'
import { FURNITURE_PRESETS } from '../constants/furniture'
import { WALL_HEIGHT } from '../constants/levels'
import { bottomOf } from './furnitureMount'
import {
  PREVIEW_ASPECT,
  PREVIEW_HEIGHT,
  PREVIEW_MARGIN,
  PREVIEW_WIDTH,
  boxCorners,
  fitCamera,
  liftOf,
  lightRig,
  partBox,
  patchAlpha,
  patchBox,
  pieceBox,
  pieceKind,
  previewKey,
  project,
  viewFor,
} from './previewFrame'

const byType = (type) => FURNITURE_PRESETS.find((p) => p.type === type)

describe('what a piece is built from', () => {
  it('knows how every piece in the catalogue is drawn, so none is left without a picture', () => {
    const kinds = new Set(FURNITURE_PRESETS.map(pieceKind))
    expect([...kinds].sort()).toEqual(['box', 'custom', 'lego-bed', 'lego-sofa', 'parts'])
  })

  it('reads the catalogue the way the 3D view does', () => {
    expect(pieceKind(byType('sofa'))).toBe('parts')
    expect(pieceKind(byType('lego-sofa'))).toBe('lego-sofa')
    expect(pieceKind(byType('lego-bed'))).toBe('lego-bed')
    expect(pieceKind(byType('table'))).toBe('box')
    expect(pieceKind(byType('custom'))).toBe('custom')
    expect(pieceKind({ type: 'from-the-future', model: 'something-new' })).toBe('box') // (a kind this version does not know is a plain box)
  })

  it('keeps one picture per kind of piece, and another when its size or colour changes', () => {
    const keys = FURNITURE_PRESETS.map(previewKey)
    expect(new Set(keys).size).toBe(keys.length)
    expect(previewKey(byType('sofa'))).not.toBe(previewKey({ ...byType('sofa'), width: 2.4 }))
    expect(previewKey(byType('sofa'))).not.toBe(previewKey({ ...byType('sofa'), color: '#ffffff' }))
    expect(previewKey(byType('sofa'))).toBe(previewKey({ ...byType('sofa') }))
  })
})

describe('where a piece is', () => {
  it('lifts a wall piece and a ceiling piece exactly as the 3D view does', () => {
    FURNITURE_PRESETS.forEach((p) => expect(liftOf(p), p.type).toBeCloseTo(bottomOf(p.type, p.height), 10))
    expect(liftOf(byType('split-ac'))).toBeGreaterThan(2)
    expect(liftOf(byType('sofa'))).toBe(0)
  })

  it('measures a turned part by its corners', () => {
    const part = { w: 0.5, h: 0.5, d: 0.25, x: 0, y: 0.5, z: 0, ry: 90 }
    const [min, max] = partBox(part, 2, 1, 2) // (1 m across, 0.5 m deep, turned a quarter: 0.5 across, 1 deep)
    expect(max[0] - min[0]).toBeCloseTo(0.5, 6)
    expect(max[2] - min[2]).toBeCloseTo(1, 6)
    expect(max[1] - min[1]).toBeCloseTo(0.5, 6)
  })

  it('has a box for every piece that holds its size, at the height it is fixed at', () => {
    FURNITURE_PRESETS.forEach((p) => {
      const { min, max } = pieceBox(p)
      const lift = liftOf(p)
      ;[0, 1, 2].forEach((k) => expect(max[k] - min[k], `${p.type} ${k}`).toBeGreaterThan(0))
      expect(min[1], p.type).toBeGreaterThanOrEqual(lift - 0.01)
      expect(max[1], p.type).toBeLessThanOrEqual(lift + p.height * 1.2 + 0.01)
      // (a part may stick out a little, a tree's leaves or a curtain's rail: never by half the piece)
      expect(max[0] - min[0], p.type).toBeLessThanOrEqual(p.width * 1.5 + 1e-9)
      expect(max[2] - min[2], p.type).toBeLessThanOrEqual(p.depth * 1.5 + 1e-9)
    })
    const fan = pieceBox(byType('ceiling-fan'))
    expect(fan.max[1]).toBeCloseTo(WALL_HEIGHT, 1) // (hangs from the ceiling)
  })
})

describe('the camera', () => {
  it('looks from the front and above for a piece on the floor, and higher for a flat one', () => {
    expect(viewFor(byType('sofa')).elevation).toBeGreaterThan(15)
    expect(viewFor(byType('sofa')).azimuth).toBeGreaterThan(0)
    expect(viewFor(byType('rug')).elevation).toBeGreaterThan(viewFor(byType('sofa')).elevation)
    expect(viewFor(byType('round-rug')).elevation).toBeGreaterThan(viewFor(byType('sofa')).elevation)
  })

  it('looks from near eye height at a piece on the wall and from below at one on the ceiling', () => {
    expect(viewFor(byType('split-ac')).elevation).toBeLessThan(viewFor(byType('sofa')).elevation)
    expect(viewFor(byType('split-ac')).elevation).toBeGreaterThanOrEqual(0)
    expect(viewFor(byType('ceiling-fan')).elevation).toBeLessThan(0)
  })

  it('fits every piece in the picture, centred, with the margin round it, and as large as that allows', () => {
    const limitY = Math.tan((24 * Math.PI) / 360) // (1 at the edge of the picture)
    FURNITURE_PRESETS.forEach((p) => {
      const box = pieceBox(p)
      const camera = fitCamera(box, viewFor(p, box))
      const points = boxCorners(box).map((corner) => project(camera, corner))
      const xs = points.map((q) => q[0])
      const ys = points.map((q) => q[1])
      const reach = 1 - PREVIEW_MARGIN * 2
      // nothing outside the margin (a hair of slack for the perspective's rounding)
      expect(Math.max(...xs.map(Math.abs)), `${p.type} across`).toBeLessThanOrEqual(reach + 0.01)
      expect(Math.max(...ys.map(Math.abs)), `${p.type} up`).toBeLessThanOrEqual(reach + 0.01)
      // centred
      expect(Math.abs(Math.min(...xs) + Math.max(...xs)) / 2, `${p.type} centred across`).toBeLessThan(0.02)
      expect(Math.abs(Math.min(...ys) + Math.max(...ys)) / 2, `${p.type} centred up`).toBeLessThan(0.02)
      // as big as it can be: one of the two directions reaches the margin
      expect(Math.max(Math.max(...xs.map(Math.abs)), Math.max(...ys.map(Math.abs))), `${p.type} fills`).toBeGreaterThan(reach - 0.03)
      expect(camera.near).toBeGreaterThan(0)
      expect(camera.far).toBeGreaterThan(camera.distance)
      expect(camera.distance).toBeGreaterThan(camera.radius * 0.8) // (never inside the piece)
    })
    expect(limitY).toBeGreaterThan(0)
  })

  it('stands further off for a bigger piece and keeps the same look', () => {
    const small = fitCamera({ min: [-0.25, 0, -0.25], max: [0.25, 0.5, 0.25] })
    const big = fitCamera({ min: [-1, 0, -1], max: [1, 2, 1] })
    expect(big.distance).toBeCloseTo(small.distance * 4, 0)
    // (the same direction from the middle of the piece)
    const dir = (c, box) => c.position.map((v, k) => v - (box.min[k] + box.max[k]) / 2)
    const a = dir(small, { min: [-0.25, 0, -0.25], max: [0.25, 0.5, 0.25] })
    const b = dir(big, { min: [-1, 0, -1], max: [1, 2, 1] })
    expect(a[1] / Math.hypot(...a)).toBeCloseTo(b[1] / Math.hypot(...b), 1)
  })

  it('makes pictures in one size, four to three', () => {
    expect(PREVIEW_WIDTH / PREVIEW_HEIGHT).toBeCloseTo(PREVIEW_ASPECT, 10)
    expect(PREVIEW_ASPECT).toBeCloseTo(4 / 3, 10)
  })
})

describe('the light and the backdrop', () => {
  it('lights from the front-left and above, with a fill on the other side and a rim behind', () => {
    const rig = lightRig(byType('sofa'))
    expect(rig.key[0]).toBeLessThan(0)
    expect(rig.key[1]).toBeGreaterThan(0.5)
    expect(rig.key[2]).toBeGreaterThan(0)
    expect(rig.fill[0]).toBeGreaterThan(0)
    expect(rig.rim[2]).toBeLessThan(0)
    Object.values(rig).forEach((v) => expect(Math.hypot(...v)).toBeCloseTo(1, 6))
  })

  it('lights a piece on the ceiling from the level, for its underside is what is seen', () => {
    expect(lightRig(byType('ceiling-fan')).key[1]).toBeLessThan(lightRig(byType('sofa')).key[1])
  })

  it('fades a patch of wall from full in the middle to nothing at the edges, the same on every side', () => {
    expect(patchAlpha(0.5, 0.5)).toBe(1)
    expect(patchAlpha(0, 0.5)).toBe(0)
    expect(patchAlpha(0.5, 1)).toBe(0)
    expect(patchAlpha(0.2, 0.5)).toBeCloseTo(patchAlpha(0.8, 0.5), 10)
    expect(patchAlpha(0.5, 0.1)).toBeCloseTo(patchAlpha(0.1, 0.5), 10)
    const along = [0, 0.1, 0.2, 0.3, 0.4, 0.5].map((u) => patchAlpha(u, 0.5))
    along.slice(1).forEach((value, i) => expect(value).toBeGreaterThanOrEqual(along[i]))
  })

  it('puts the wall patch behind a wall piece and the ceiling patch over a ceiling piece, wider than the piece', () => {
    const ac = pieceBox(byType('split-ac'))
    const wall = patchBox(ac, 'wall')
    expect(wall.z).toBeLessThan(ac.min[2])
    expect(wall.width).toBeGreaterThan(ac.max[0] - ac.min[0])
    expect(wall.height).toBeGreaterThan(ac.max[1] - ac.min[1])
    const fan = pieceBox(byType('ceiling-fan'))
    const ceiling = patchBox(fan, 'ceiling')
    expect(ceiling.y).toBeGreaterThan(fan.max[1])
    expect(ceiling.width).toBeGreaterThan(fan.max[0] - fan.min[0])
    expect(ceiling.depth).toBeGreaterThan(fan.max[2] - fan.min[2])
  })
})
