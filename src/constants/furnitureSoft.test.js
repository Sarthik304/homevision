import { describe, expect, it } from 'vitest'
import { FURNITURE_PRESETS, furnitureKind } from './furniture'
import { model3d } from './furnitureFittings'
import { softKit } from './furnitureSoft'

// the soft pieces this file's helpers build
const SOFT_SEATING = ['sofa', 'corner-sofa', 'armchair', 'pouf', 'bench', 'dining-chair', 'bar-stool', 'office-chair']
const RUGS = ['rug', 'round-rug']

// where a part reaches in metres from the middle of the piece's footprint (x, z) and up from the floor (y). A pad is a box with rounded edges
// (so a turned one reaches less far than its corners would), and it bulges outward by its `k` at the middle of each face
function reach(piece, part) {
  const a = (part.w * piece.width) / 2
  const b = (part.d * piece.depth) / 2
  const h = (part.h * piece.height) / 2
  const pad = part.s === 'pad'
  const puff = pad ? part.k : 0
  const round = pad ? Math.min(part.r, 0.98 * Math.min(a, b, h)) : 0
  const turn = ((part.ry ?? 0) * Math.PI) / 180
  const cos = Math.abs(Math.cos(turn))
  const sin = Math.abs(Math.sin(turn))
  const spanX = cos * (a - round) + sin * (b - round) + round + puff
  const spanZ = sin * (a - round) + cos * (b - round) + round + puff
  const y = part.y * piece.height
  return { x0: part.x * piece.width - spanX, x1: part.x * piece.width + spanX, y0: y - h - puff, y1: y + h + puff, z0: part.z * piece.depth - spanZ, z1: part.z * piece.depth + spanZ }
}

describe('softKit', () => {
  const m = model3d({ width: 2, height: 1, depth: 1 }, (kit) => kit)
  const { cushion, legs } = softKit(m)

  it('draws a cushion by its outside: the puff comes out of its box, so it never grows past what was asked for', () => {
    const part = cushion([-0.5, 0.5], [0.2, 0.6], [-0.3, 0.3], 'body', { r: 0.05, k: 0.04 })
    expect(part).toMatchObject({ s: 'pad', c: 'body', mat: 'fabric', r: 0.05, k: 0.04 })
    // the box is 0.04 smaller at each side (in fractions of the 2 x 1 x 1 m piece), and the puff brings the surface back out to the asked size
    expect(part.w * 2 + 2 * 0.04).toBeCloseTo(1, 3)
    expect(part.h * 1 + 2 * 0.04).toBeCloseTo(0.4, 3)
    expect(part.d * 1 + 2 * 0.04).toBeCloseTo(0.6, 3)
    expect(part.x).toBeCloseTo(0, 3)
    expect(part.y).toBeCloseTo(0.4, 3)
  })

  it('never turns a thin cushion inside out, however big the puff', () => {
    const part = cushion([0, 0.05], [0, 0.05], [0, 0.05], 'body', { k: 0.5 })
    expect(part.w).toBeGreaterThan(0)
    expect(part.h).toBeGreaterThan(0)
    expect(part.d).toBeGreaterThan(0)
  })

  it('passes the cloth and the turn on', () => {
    expect(cushion([0, 1], [0, 0.3], [0, 1], 'cream', { mat: 'velvet', r: 0.05, k: 0.02, ry: 20 })).toMatchObject({ mat: 'velvet', ry: 20, c: 'cream' })
  })

  it('stands legs on the floor, each wider at the top than at the foot', () => {
    const parts = legs([[-0.5, -0.3], [0.5, 0.3]], { height: 0.12, top: 0.05, foot: 0.03 })
    expect(parts).toHaveLength(4) // two steps a leg
    parts.forEach((part) => expect(part.s).toBe('cyl'))
    expect(Math.min(...parts.map((part) => part.y - part.h / 2))).toBeCloseTo(0, 3)
    expect(Math.max(...parts.map((part) => part.y + part.h / 2))).toBeCloseTo(0.12, 3)
    const [foot, top] = parts
    expect(foot.y).toBeLessThan(top.y)
    expect(foot.w).toBeLessThan(top.w)
  })
})

describe('the soft seating, rugs and curtain', () => {
  const piece = (type) => furnitureKind(type)

  it('are upholstered: soft parts in cloth, no more than sixteen of them', () => {
    SOFT_SEATING.forEach((type) => {
      const pads = piece(type).model.filter((part) => part.s === 'pad')
      expect(pads.length, type).toBeGreaterThanOrEqual(1)
      expect(pads.length, type).toBeLessThanOrEqual(16)
    })
    expect(piece('sofa').model.filter((part) => part.s === 'pad').length).toBeGreaterThanOrEqual(8) // arms, back, seats, back cushions, a scatter cushion
  })

  it('keep the sofas in woven cloth and the pouf and the feature armchair in velvet', () => {
    const cloths = (type) => new Set(piece(type).model.filter((part) => part.s === 'pad').map((part) => part.mat))
    expect(cloths('sofa').has('fabric')).toBe(true)
    expect(cloths('corner-sofa').has('fabric')).toBe(true)
    expect([...cloths('pouf')]).toEqual(['velvet'])
    expect([...cloths('armchair')]).toEqual(['velvet'])
  })

  it('give the sofa two seat cushions with a seam between them, and one cushion in a colour of its own', () => {
    const pads = piece('sofa').model.filter((part) => part.s === 'pad')
    const seats = pads.filter((part) => part.c === 'body' && part.y < 0.5 && part.h * piece('sofa').height > 0.15 && part.d > 0.7 * piece('sofa').depth / piece('sofa').depth)
    expect(seats.length).toBeGreaterThanOrEqual(2)
    expect(pads.some((part) => part.c === 'cream' && part.ry)).toBe(true)
  })

  it('stay inside their boxes, puff and all', () => {
    ;[...SOFT_SEATING, ...RUGS, 'curtain'].forEach((type) => {
      const p = piece(type)
      p.model.forEach((part, i) => {
        const r = reach(p, part)
        const slack = 0.002
        expect(r.x0, `${type} part ${i}`).toBeGreaterThanOrEqual(-p.width / 2 - slack)
        expect(r.x1, `${type} part ${i}`).toBeLessThanOrEqual(p.width / 2 + slack)
        expect(r.z0, `${type} part ${i}`).toBeGreaterThanOrEqual(-p.depth / 2 - slack)
        expect(r.z1, `${type} part ${i}`).toBeLessThanOrEqual(p.depth / 2 + slack)
        expect(r.y0, `${type} part ${i}`).toBeGreaterThanOrEqual(-0.001)
        expect(r.y1, `${type} part ${i}`).toBeLessThanOrEqual(p.height + slack)
      })
    })
  })

  it('keep the rugs flat, in a pile, and walkable', () => {
    RUGS.forEach((type) => {
      const p = piece(type)
      expect(p.height).toBe(0.02)
      expect(p.blocks).toBe(false)
      expect(Math.max(...p.model.map((part) => (part.y + part.h / 2) * p.height))).toBeLessThanOrEqual(0.02 + 1e-9)
    })
    const pile = piece('rug').model.filter((part) => part.s === 'pad')
    expect(pile.length).toBeGreaterThanOrEqual(2)
    pile.forEach((part) => expect(part.mat).toBe('pile'))
  })

  it('hang the curtain in woven soft folds that overlap, from a rod', () => {
    const { model } = piece('curtain')
    const folds = model.filter((part) => part.s === 'pad')
    expect(folds.length).toBeGreaterThanOrEqual(8)
    folds.forEach((part) => expect(part.mat).toBe('fabric'))
    expect(model.some((part) => part.c === 'dark')).toBe(true) // the rod
    const tall = folds.filter((part) => part.h > 0.8)
    const sorted = tall.map((part) => part.x).sort((a, b) => a - b)
    const gaps = sorted.slice(1).map((x, i) => x - sorted[i])
    expect(Math.max(...gaps)).toBeLessThan(tall[0].w) // each fold is wider than the step to the next: no wall shows between them
  })

  it('keep the catalogue as it was: the same sizes, names and 2D drawings', () => {
    expect(FURNITURE_PRESETS.find((p) => p.type === 'sofa')).toMatchObject({ width: 2.0, depth: 0.9, height: 0.8, plan: 'plain' })
    expect(piece('armchair')).toMatchObject({ width: 0.8, depth: 0.85, height: 0.85 })
    expect(piece('corner-sofa')).toMatchObject({ width: 2.6, depth: 1.6, height: 0.85 })
    expect(piece('curtain')).toMatchObject({ width: 2, depth: 0.15, height: 2.6, mount: 'wall', elevation: 0.1 })
  })
})
