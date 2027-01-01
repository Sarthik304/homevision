import { describe, expect, it } from 'vitest'
import { FURNITURE_CATEGORIES, FURNITURE_PRESETS, furnitureKind } from './furniture'
import { PART_COLOR_KEYS } from './furnitureFittings'
import { SOFT_MATERIAL_KEYS } from '../utils/softMaterials'
import { WALL_HEIGHT } from './levels'
import { INITIAL_ROOMS } from './initialLayout'
import { TEMPLATES, buildTemplate } from './templates'
import { sanitizeRooms } from '../utils/sanitizeRooms'
import { bottomOf } from '../utils/furnitureMount'

// the pieces the sample home and the ready-made homes are furnished with: they must not change
const FIRST_SEVEN = ['bed', 'lego-bed', 'sofa', 'lego-sofa', 'table', 'chair', 'wardrobe']
const BUILT_IN_MODELS = ['box', 'sofa', 'lego-bed'] // (drawn by Room3D itself)
const NEW_KINDS = ['pooja-unit', 'curtain', 'ceiling-light', 'pendant-light', 'ceiling-fan', 'split-ac', 'geyser', 'washing-machine', 'chimney']

describe('the furniture catalogue', () => {
  it('has the first seven pieces as they were, in the same order, then the new ones', () => {
    expect(FURNITURE_PRESETS.slice(0, 7).map((p) => p.type)).toEqual(FIRST_SEVEN)
    expect(FURNITURE_PRESETS.slice(0, 7).map((p) => [p.label, p.width, p.depth, p.height, p.color])).toEqual([
      ['Bed', 1.6, 2.0, 0.6, '#8ecae6'],
      ['Red Bed', 1.6, 2.0, 0.6, '#C4131C'],
      ['Sofa', 2.0, 0.9, 0.8, '#c77dff'],
      ['Red Sofa', 2.0, 1.0, 0.6, '#c91a09'],
      ['Table', 1.2, 0.8, 0.75, '#dda15e'],
      ['Chair', 0.5, 0.5, 0.9, '#606c38'],
      ['Wardrobe', 1.2, 0.6, 2.0, '#6d6875'],
    ])
  })

  it('has the pieces an Indian home plan was missing', () => {
    const types = FURNITURE_PRESETS.map((p) => p.type)
    NEW_KINDS.forEach((type) => expect(types).toContain(type))
  })

  it('gives every piece its own type and name', () => {
    expect(new Set(FURNITURE_PRESETS.map((p) => p.type)).size).toBe(FURNITURE_PRESETS.length)
    expect(new Set(FURNITURE_PRESETS.map((p) => p.label)).size).toBe(FURNITURE_PRESETS.length)
  })

  describe.each(FURNITURE_PRESETS.map((preset) => [preset.type, preset]))('%s', (type, preset) => {
    it('has a name, a real size and a colour', () => {
      expect(preset.label.length).toBeGreaterThan(0)
      ;['width', 'depth', 'height'].forEach((key) => {
        expect(preset[key]).toBeGreaterThanOrEqual(0.01) // (a rug is a few centimetres thick)
        expect(preset[key]).toBeLessThanOrEqual(5)
      })
      expect(preset.color).toMatch(/^#[0-9a-f]{6}$/i)
    })

    it('is listed under one of the groups, and can be found by other names', () => {
      expect(FURNITURE_CATEGORIES).toContain(preset.category)
      expect(Array.isArray(preset.keywords)).toBe(true)
      expect(preset.keywords.length).toBeGreaterThan(0)
    })

    it('has a 2D drawing: plain, or shapes that stay inside the piece', () => {
      if (preset.plan === 'plain') return
      expect(preset.plan.length).toBeGreaterThan(0)
      preset.plan.forEach((shape) => {
        expect(['rect', 'circle', 'line']).toContain(shape.k)
        const spots = shape.k === 'line' ? shape.pts : [shape.x, shape.y]
        expect(spots.length).toBeGreaterThan(0)
        spots.forEach((n) => {
          expect(n).toBeGreaterThanOrEqual(-0.001)
          expect(n).toBeLessThanOrEqual(1.001)
        })
        if (shape.k === 'line') {
          expect(shape.pts.length % 2).toBe(0)
          expect(shape.pts.length).toBeGreaterThanOrEqual(4)
        }
        if (shape.k === 'rect') {
          expect(shape.x + shape.w).toBeLessThanOrEqual(1.001)
          expect(shape.y + shape.h).toBeLessThanOrEqual(1.001)
        }
        if (shape.k === 'circle') expect(shape.r).toBeGreaterThan(0)
        if (shape.fill !== undefined) expect(['light', 'dark']).toContain(shape.fill)
      })
    })

    it('has a 3D model: a hand-built one, or a few simple parts that stay inside the piece', () => {
      if (typeof preset.model === 'string') return expect(BUILT_IN_MODELS).toContain(preset.model)
      expect(preset.model.length).toBeGreaterThan(0)
      expect(preset.model.length).toBeLessThanOrEqual(30) // (cheap to draw)
      expect(preset.model.filter((part) => part.s === 'pad').length).toBeLessThanOrEqual(16) // (each soft part is about 1,500 triangles)
      preset.model.forEach((part) => {
        expect(['box', 'cyl', 'cone', 'sph', 'pad']).toContain(part.s)
        if (part.s === 'pad') {
          expect(SOFT_MATERIAL_KEYS).toContain(part.mat)
          expect(part.r).toBeGreaterThan(0)
          expect(part.k).toBeGreaterThanOrEqual(0)
        }
        expect(PART_COLOR_KEYS).toContain(part.c)
        ;['w', 'h', 'd'].forEach((key) => expect(part[key]).toBeGreaterThan(0))
        expect(Math.abs(part.x) + part.w / 2).toBeLessThanOrEqual(0.5 + 0.03)
        expect(Math.abs(part.z) + part.d / 2).toBeLessThanOrEqual(0.5 + 0.03)
        expect(part.y - part.h / 2).toBeGreaterThanOrEqual(-0.001)
        expect(part.y + part.h / 2).toBeLessThanOrEqual(1.001)
      })
    })

    it('says how it is fixed, if it is not on the floor, and stays under the ceiling', () => {
      if (preset.mount === undefined) return expect(preset.elevation).toBeUndefined()
      expect(['wall', 'ceiling']).toContain(preset.mount)
      if (preset.mount === 'wall') expect(preset.elevation).toBeGreaterThanOrEqual(0)
      const bottom = bottomOf(type, preset.height)
      expect(bottom).toBeGreaterThanOrEqual(0)
      expect(bottom + preset.height).toBeLessThanOrEqual(WALL_HEIGHT + 1e-9)
    })

    it('is accepted when a design is loaded, and comes back exactly as it was', () => {
      const piece = { id: 'f1', type, label: preset.label, x: 0.2, y: 0.4, width: preset.width, depth: preset.depth, height: preset.height, color: preset.color, rotation: 0 }
      const [room] = sanitizeRooms([{ id: 'r1', name: 'Room', x: 0, y: 0, width: 5, height: 4, furniture: [piece] }])
      expect(room.furniture).toEqual([piece])
      expect(furnitureKind(type)).toBe(preset)
    })
  })

  it('matches the sizes asked for in a real home', () => {
    const size = (type) => furnitureKind(type)
    expect(size('split-ac')).toMatchObject({ width: 0.9, depth: 0.25, height: 0.3, mount: 'wall' })
    expect(size('split-ac').elevation).toBeGreaterThanOrEqual(2)
    expect(size('ceiling-fan')).toMatchObject({ width: 1.2, depth: 1.2, mount: 'ceiling' })
    expect(size('curtain')).toMatchObject({ width: 2, mount: 'wall' })
    expect(size('curtain').depth).toBeLessThanOrEqual(0.2)
    expect(size('pooja-unit')).toMatchObject({ width: 0.9, depth: 0.4, height: 1.8 })
    expect(size('ceiling-light')).toMatchObject({ width: 0.4, depth: 0.4, mount: 'ceiling' })
  })

  it('does not know a kind it was not given, and is not fooled by the names every object has', () => {
    expect(furnitureKind('hoverboard')).toBeUndefined()
    expect(furnitureKind('constructor')).toBeUndefined()
    expect(furnitureKind('__proto__')).toBeUndefined()
    expect(furnitureKind(undefined)).toBeUndefined()
  })

  it('keeps a piece of a kind this version does not know, as a design saved by a newer version has it', () => {
    const odd = { id: 'f9', type: 'hoverboard', label: 'Hoverboard', x: 1, y: 1, width: 1, depth: 1, height: 0.2, color: '#123456', rotation: 0 }
    const [room] = sanitizeRooms([{ id: 'r1', name: 'Room', x: 0, y: 0, width: 5, height: 4, furniture: [odd] }])
    expect(room.furniture).toEqual([odd])
  })
})

describe('the sample home and the ready-made homes', () => {
  const kindsIn = (rooms) => new Set(rooms.flatMap((r) => r.furniture.map((f) => f.type)))

  it('are furnished with the first seven pieces only, as they always were', () => {
    expect([...kindsIn(INITIAL_ROOMS)].every((type) => FIRST_SEVEN.includes(type))).toBe(true)
    TEMPLATES.forEach(({ key }) => expect([...kindsIn(buildTemplate(key))].every((type) => FIRST_SEVEN.includes(type))).toBe(true))
  })
})
