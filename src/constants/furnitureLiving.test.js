import { describe, expect, it } from 'vitest'
import { FURNITURE_PRESETS, furnitureKind } from './furniture'
import { LIVING } from './furnitureLiving'
import { searchFurniture } from '../utils/furnitureSearch'
import { WALL_HEIGHT } from './levels'
import { bottomOf } from '../utils/furnitureMount'

// the pieces asked for, in the order they are listed
const TYPES = [
  'armchair', 'corner-sofa', 'pouf', 'coffee-table', 'round-coffee-table', 'side-table', 'console-table', 'round-dining-table',
  'large-dining-table', 'dining-chair', 'bar-stool', 'bench', 'rug', 'round-rug', 'indoor-plant', 'full-length-mirror', 'wall-shelf', 'floor-lamp',
]
const ROUND = ['pouf', 'round-coffee-table', 'side-table', 'round-dining-table', 'bar-stool', 'round-rug', 'indoor-plant', 'floor-lamp']
const RUGS = ['rug', 'round-rug']
const WALL = ['full-length-mirror', 'wall-shelf']
const piece = (type) => LIVING.find((p) => p.type === type)

// the ordinary words the names are made of: a name with any other word in it (a maker's or a product's name) is not allowed
const PLAIN_WORDS = new Set(['armchair', 'corner', 'sofa', 'pouf', 'coffee', 'table', 'round', 'side', 'console', 'dining', 'large', 'chair', 'bar', 'stool', 'bench', 'rug', 'indoor', 'plant', 'full', 'length', 'mirror', 'wall', 'shelf', 'floor', 'lamp'])
const wordsOf = (text) => text.toLowerCase().split(/[^a-z]+/).filter(Boolean)

describe('the living room, dining and decor pieces', () => {
  it('has the eighteen pieces asked for, in that order', () => {
    expect(LIVING.map((p) => p.type)).toEqual(TYPES)
  })

  it('are all in the catalogue, the same objects, still in that order', () => {
    TYPES.forEach((type) => expect(furnitureKind(type)).toBe(piece(type)))
    expect(FURNITURE_PRESETS.filter((p) => TYPES.includes(p.type)).map((p) => p.type)).toEqual(TYPES)
  })

  it('are listed in the right groups', () => {
    const groupOf = (type) => piece(type).category
    TYPES.slice(0, 12).forEach((type) => expect(groupOf(type)).toBe('Living & dining'))
    ;['rug', 'round-rug', 'indoor-plant', 'full-length-mirror', 'wall-shelf'].forEach((type) => expect(groupOf(type)).toBe('Pooja & decor'))
    expect(groupOf('floor-lamp')).toBe('Lights, fans & AC')
  })

  it('come in the sizes such furniture usually has, in metres', () => {
    const size = (type) => [piece(type).width, piece(type).depth, piece(type).height]
    expect(size('armchair')).toEqual([0.8, 0.85, 0.85])
    expect(size('corner-sofa')).toEqual([2.6, 1.6, 0.85])
    expect(size('coffee-table')).toEqual([1.0, 0.55, 0.42])
    expect(size('console-table')).toEqual([1.1, 0.35, 0.8])
    expect(size('large-dining-table')).toEqual([1.8, 0.9, 0.75])
    expect(size('dining-chair')).toEqual([0.45, 0.5, 0.85])
    expect(size('rug')).toEqual([2.0, 1.4, 0.02])
    expect(size('floor-lamp')).toEqual([0.35, 0.35, 1.6])
    // a table is knee to waist high, a seat is about knee high, a bar stool is higher
    expect(piece('coffee-table').height).toBeLessThan(0.5)
    expect(piece('side-table').height).toBeLessThan(0.6)
    expect(piece('large-dining-table').height).toBeGreaterThanOrEqual(0.72)
    expect(piece('round-dining-table').height).toBeGreaterThanOrEqual(0.72)
    expect(piece('bar-stool').height).toBeGreaterThan(piece('dining-chair').height - 0.2)
    expect(piece('bench').height).toBeLessThan(0.5)
  })

  it('have a round footprint where the piece is round, and only there', () => {
    LIVING.forEach((p) => expect(p.round === true).toBe(ROUND.includes(p.type)))
    ROUND.forEach((type) => expect(piece(type).width).toBe(piece(type).depth))
  })

  it('fix the mirror and the shelf to the wall at the heights chosen', () => {
    expect(piece('full-length-mirror')).toMatchObject({ mount: 'wall', elevation: 0.1, width: 0.5, depth: 0.05, height: 1.6 })
    expect(piece('wall-shelf')).toMatchObject({ mount: 'wall', elevation: 1.4, width: 0.8, depth: 0.2 })
    WALL.forEach((type) => {
      expect(bottomOf(type, piece(type).height) + piece(type).height).toBeLessThan(WALL_HEIGHT)
    })
    LIVING.filter((p) => !WALL.includes(p.type)).forEach((p) => expect(p.mount).toBeUndefined())
  })

  it('lets a rug be walked over, and nothing else', () => {
    RUGS.forEach((type) => {
      expect(piece(type).blocks).toBe(false)
      expect(piece(type).height).toBeLessThanOrEqual(0.03) // (lies flat on the floor)
      piece(type).model.forEach((part) => expect(['box', 'cyl', 'pad']).toContain(part.s)) // (a flat pile of soft pad, and a fringe or round layers)
    })
    LIVING.filter((p) => !RUGS.includes(p.type)).forEach((p) => expect(p.blocks).toBeUndefined())
  })

  it('draws the rug with a border line', () => {
    const border = piece('rug').plan.find((shape) => shape.k === 'rect' && shape.fill === undefined)
    expect(border).toBeDefined()
    expect(border.x).toBeGreaterThan(0)
    expect(border.x + border.w).toBeLessThan(1)
  })

  it('leaves the open corner of the corner sofa empty, in the model and in the plan', () => {
    const sofa = piece('corner-sofa')
    // the open corner is at the front (+z) on the left (-x): from the left edge to 63% across, and from 9% in front of the middle to the front
    // (a soft part is drawn smaller than it looks: its puff brings it out to its full size, so the puff counts as part of the reach)
    const puffOf = (part, size) => (part.k ?? 0) / size
    sofa.model.forEach((part) => {
      const inOpenColumn = part.x - part.w / 2 < 0.13
      const inOpenRow = part.z + part.d / 2 > 0.1
      expect(inOpenColumn && inOpenRow).toBe(false)
    })
    // the sofa reaches the back wall along the whole width, and the front along the right side
    expect(Math.min(...sofa.model.map((part) => part.z - part.d / 2 - puffOf(part, sofa.depth)))).toBeCloseTo(-0.5, 2)
    expect(Math.max(...sofa.model.map((part) => part.z + part.d / 2 + puffOf(part, sofa.depth)))).toBeCloseTo(0.5, 2)
    expect(Math.max(...sofa.model.map((part) => part.x + part.w / 2 + puffOf(part, sofa.width)))).toBeCloseTo(0.5, 2)
    const outline = sofa.plan.find((shape) => shape.k === 'line' && shape.closed)
    expect(outline.pts).toHaveLength(12) // six corners: an L
    const corner = sofa.plan.find((shape) => shape.k === 'rect' && shape.x === 0)
    expect(corner.y + corner.h).toBeCloseTo(1, 2) // the empty corner reaches the front edge, on the left
  })

  it('puts the back of a dining chair at the back, and the glass of the mirror at the front', () => {
    const tallest = Math.max(...piece('dining-chair').model.map((part) => part.y + part.h / 2))
    const tallParts = piece('dining-chair').model.filter((part) => part.y + part.h / 2 > tallest - 0.01)
    tallParts.forEach((part) => expect(part.z).toBeLessThan(0))
    const mirror = piece('full-length-mirror').model
    const glass = mirror.find((part) => part.c === 'glass')
    expect(glass.z).toBeGreaterThan(Math.max(...mirror.filter((part) => part !== glass).map((part) => part.z)))
  })

  it('have their lowest part at the underside of the piece (nothing floats, nothing sinks)', () => {
    LIVING.forEach((p) => {
      const lowest = Math.min(...p.model.map((part) => part.y - part.h / 2 - (part.k ?? 0) / p.height)) // (a soft part's puff reaches the floor)
      expect(lowest).toBeCloseTo(0, 3)
    })
  })

  it('are cheap to draw: a few parts and a few shapes each', () => {
    LIVING.forEach((p) => {
      expect(p.model.length).toBeLessThanOrEqual(30)
      expect(p.model.filter((part) => part.s === 'pad').length).toBeLessThanOrEqual(16) // (each soft part is about 1,500 triangles)
      expect(p.plan.length).toBeGreaterThanOrEqual(1)
      expect(p.plan.length).toBeLessThanOrEqual(6)
    })
  })

  it('has its own name for every piece, in ordinary words only, and no light-fitting colour', () => {
    const labels = FURNITURE_PRESETS.map((p) => p.label)
    LIVING.forEach((p) => {
      expect(labels.filter((label) => label === p.label)).toHaveLength(1)
      expect(wordsOf(p.label).every((word) => PLAIN_WORDS.has(word))).toBe(true)
      expect(p.model.every((part) => part.c !== 'glow')).toBe(true)
    })
  })

  it('has four to ten other names for each piece, in plain lower case', () => {
    LIVING.forEach((p) => {
      expect(p.keywords.length).toBeGreaterThanOrEqual(4)
      expect(p.keywords.length).toBeLessThanOrEqual(10)
      p.keywords.forEach((keyword) => expect(keyword).toMatch(/^[a-z]+( [a-z]+)*$/))
    })
  })

  it('keeps clear of the words other searches rely on', () => {
    // typing these must still find only the pieces it was written for (the car, the grown-up, the fans, the lights, the AC)
    ;['fan', 'adult', 'light', 'ac', 'curtain', 'mandir', 'hood', 'bathroom', 'war'].forEach((word) => {
      const hits = searchFurniture(LIVING, word)
      expect(hits.map((p) => p.type)).toEqual([])
    })
    expect(searchFurniture(LIVING, 'car').every((p) => p.type === 'rug' || p.type === 'round-rug')).toBe(true) // (only through "carpet")
  })

  it('is found first by its own name, even where one name sits inside another', () => {
    LIVING.forEach((p) => expect(searchFurniture(FURNITURE_PRESETS, p.label)[0].type).toBe(p.type))
    // the shorter name comes earlier in the list
    const order = (a, b) => TYPES.indexOf(a) < TYPES.indexOf(b)
    expect(order('coffee-table', 'round-coffee-table')).toBe(true)
    expect(order('rug', 'round-rug')).toBe(true)
    // and typing a name that is only part of a longer one still finds the pieces that have it
    const found = (query) => searchFurniture(FURNITURE_PRESETS, query).map((p) => p.type)
    expect(found('coffee table').slice(0, 2)).toEqual(['coffee-table', 'round-coffee-table'])
    expect(found('side table')[0]).toBe('side-table')
    expect(found('dining table')).toEqual(expect.arrayContaining(['round-dining-table', 'large-dining-table']))
    expect(found('Dining chair')[0]).toBe('dining-chair')
    expect(found('Large dining table')[0]).toBe('large-dining-table')
    expect(found('Round dining table')[0]).toBe('round-dining-table')
  })
})
