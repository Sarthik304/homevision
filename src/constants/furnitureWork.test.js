import { describe, expect, it } from 'vitest'
import { WORK_KITCHEN_BATH } from './furnitureWork'
import { FURNITURE_CATEGORIES, FURNITURE_PRESETS, furnitureKind } from './furniture'
import { WALL_HEIGHT } from './levels'
import { searchFurniture } from '../utils/furnitureSearch'

const TYPES = [
  'desk', 'corner-desk', 'office-chair', 'drawer-unit', 'filing-cabinet',
  'kitchen-island', 'base-cabinet', 'wall-cabinet', 'tall-cabinet', 'sink-unit', 'cooker', 'dishwasher', 'utility-shelving',
  'bathtub', 'shower-enclosure', 'vanity-unit', 'mirror-cabinet', 'laundry-basket',
]

const piece = (type) => WORK_KITCHEN_BATH.find((p) => p.type === type)
// a part of a piece's 3D model as a box in metres from the middle of the footprint (x across, y up from the floor, z to the front)
const metres = (p, part) => ({
  x0: (part.x - part.w / 2) * p.width,
  x1: (part.x + part.w / 2) * p.width,
  y0: (part.y - part.h / 2) * p.height,
  y1: (part.y + part.h / 2) * p.height,
  z0: (part.z - part.d / 2) * p.depth,
  z1: (part.z + part.d / 2) * p.depth,
  c: part.c,
})
const parts = (type) => piece(type).model.map((part) => metres(piece(type), part))
// whether any part of `type` that reaches at least `height` metres up covers the spot (x, z) seen from above
const coveredAbove = (type, height, x, z) => parts(type).some((b) => b.y1 >= height && b.x0 <= x && x <= b.x1 && b.z0 <= z && z <= b.z1)
const frontmost = (type) => Math.max(...parts(type).map((b) => b.z1))

describe('the study, kitchen and bathroom pieces', () => {
  it('are the eighteen asked for, in this order, in their groups', () => {
    expect(WORK_KITCHEN_BATH.map((p) => p.type)).toEqual(TYPES)
    expect(WORK_KITCHEN_BATH.map((p) => p.category)).toEqual([
      ...Array(5).fill('Study & office'),
      ...Array(8).fill('Kitchen & utility'),
      ...Array(5).fill('Bathroom'),
    ])
    WORK_KITCHEN_BATH.forEach((p) => expect(FURNITURE_CATEGORIES).toContain(p.category))
  })

  it('are in the catalogue, as the same entries', () => {
    WORK_KITCHEN_BATH.forEach((p) => expect(furnitureKind(p.type)).toBe(p))
    expect(FURNITURE_PRESETS.filter((p) => TYPES.includes(p.type))).toEqual(WORK_KITCHEN_BATH)
  })

  it('are the usual sizes in a real home', () => {
    const size = (type) => [piece(type).width, piece(type).depth, piece(type).height]
    expect(size('desk')).toEqual([1.4, 0.65, 0.75])
    expect(size('corner-desk')).toEqual([1.6, 1.4, 0.75])
    expect(size('base-cabinet')).toEqual([0.6, 0.6, 0.9]) // (a 60 cm kitchen unit, with its worktop at 90 cm)
    expect(size('cooker')).toEqual([0.6, 0.6, 0.9])
    expect(size('dishwasher')).toEqual([0.6, 0.6, 0.85])
    expect(size('bathtub')).toEqual([1.7, 0.75, 0.55])
    expect(size('shower-enclosure')).toEqual([0.9, 0.9, 2.0])
  })

  it('keep a kitchen run level: the worktops of the base unit, the sink unit and the island are all 90 cm up', () => {
    const worktop = (type) => Math.max(...parts(type).filter((b) => b.c === 'stone' || b.c === 'wood').map((b) => b.y1))
    expect(worktop('base-cabinet')).toBeCloseTo(0.9, 6)
    expect(worktop('sink-unit')).toBeCloseTo(0.9, 6)
    expect(worktop('kitchen-island')).toBeCloseTo(0.9, 6)
  })

  it('fix the wall cabinet and the mirror cabinet to the wall, at the heights asked for, and nothing else', () => {
    const onWall = WORK_KITCHEN_BATH.filter((p) => p.mount !== undefined)
    expect(onWall.map((p) => [p.type, p.mount, p.elevation])).toEqual([
      ['wall-cabinet', 'wall', 1.4],
      ['mirror-cabinet', 'wall', 1.3],
    ])
    onWall.forEach((p) => {
      expect(p.depth).toBeLessThanOrEqual(0.35) // (shallow: they hang flat on the wall)
      expect(p.elevation + p.height).toBeLessThanOrEqual(WALL_HEIGHT)
    })
  })

  it('are round only where the piece is: the chair and the laundry basket', () => {
    expect(WORK_KITCHEN_BATH.filter((p) => p.round).map((p) => p.type)).toEqual(['office-chair', 'laundry-basket'])
    expect(piece('office-chair')).toMatchObject({ width: 0.6, depth: 0.6 })
    expect(piece('laundry-basket')).toMatchObject({ width: 0.4, depth: 0.4 })
  })

  it('are all things to stand in the way: none can be walked through', () => {
    WORK_KITCHEN_BATH.forEach((p) => expect(p.blocks).toBeUndefined())
  })

  it('have names with plain words only, each name and type used once in the whole catalogue', () => {
    WORK_KITCHEN_BATH.forEach((p) => {
      expect(p.label).toMatch(/^[A-Z][a-z]+( [a-z]+)*$/)
      expect(p.type).toMatch(/^[a-z]+(-[a-z]+)*$/)
      expect(FURNITURE_PRESETS.filter((q) => q.label === p.label)).toHaveLength(1)
      expect(FURNITURE_PRESETS.filter((q) => q.type === p.type)).toHaveLength(1)
    })
  })

  it('have 4 to 10 other names each, in lower case, for searching', () => {
    WORK_KITCHEN_BATH.forEach((p) => {
      expect(p.keywords.length).toBeGreaterThanOrEqual(4)
      expect(p.keywords.length).toBeLessThanOrEqual(10)
      p.keywords.forEach((word) => expect(word).toBe(word.toLowerCase()))
    })
  })

  it('never use the colour reserved for lit ceiling lights, and stay within 14 parts', () => {
    WORK_KITCHEN_BATH.forEach((p) => {
      expect(p.model.some((part) => part.c === 'glow')).toBe(false)
      expect(p.model.length).toBeLessThanOrEqual(14)
    })
  })
})

describe('finding them by typing', () => {
  const first = (query) => searchFurniture(FURNITURE_PRESETS, query)[0]?.label

  it('finds each piece first by its own name, the shorter name before the longer one that contains it', () => {
    ;['Desk', 'Corner desk', 'Base cabinet', 'Wall cabinet', 'Tall kitchen cabinet', 'Sink unit', 'Cooker', 'Dishwasher', 'Kitchen island'].forEach((label) =>
      expect(first(label)).toBe(label)
    )
    expect(searchFurniture(FURNITURE_PRESETS, 'desk').map((p) => p.label).slice(0, 2)).toEqual(['Desk', 'Corner desk'])
    expect(searchFurniture(FURNITURE_PRESETS, 'corner desk').map((p) => p.label)).toEqual(['Corner desk'])
  })

  it('finds the new words, and leaves "counter" to the kitchen counter', () => {
    expect(searchFurniture(FURNITURE_PRESETS, 'cooker').map((p) => p.label)).toEqual(expect.arrayContaining(['Cooker', 'Chimney']))
    expect(searchFurniture(FURNITURE_PRESETS, 'counter').map((p) => p.label)[0]).toBe('Kitchen counter')
    expect(first('study table')).toBe('Table')
    expect(first('bath')).toBe('Bathtub')
    expect(first('laundry')).toBe('Laundry basket')
  })
})

describe('how they are built', () => {
  it('has fronts that face the front (+z): the pieces with doors and drawers reach it, and the doors stand out of the box', () => {
    ;['desk', 'drawer-unit', 'filing-cabinet', 'base-cabinet', 'wall-cabinet', 'tall-cabinet', 'sink-unit', 'cooker', 'dishwasher', 'vanity-unit'].forEach((type) => {
      const p = piece(type)
      expect(frontmost(type), type).toBeGreaterThan(p.depth / 2 - 0.06)
      const back = Math.min(...parts(type).map((b) => b.z0))
      expect(back, type).toBeLessThan(-p.depth / 2 + 0.06) // (and the back is against the wall)
    })
  })

  it('has a kitchen island whose worktop overhangs the front (+z) while its cupboard doors are on the back side', () => {
    const boxes = parts('kitchen-island')
    const top = boxes.find((b) => b.c === 'wood')
    const body = boxes.find((b) => b.c === 'dim') // (the cupboards under the worktop)
    expect(top.z1).toBeCloseTo(piece('kitchen-island').depth / 2, 6)
    expect(top.z1 - body.z1).toBeGreaterThanOrEqual(0.2) // (room for knees and stools)
    const doors = boxes.filter((b) => b.c === 'body')
    expect(doors).toHaveLength(4)
    doors.forEach((door) => expect(door.z1).toBeLessThanOrEqual(body.z0 + 0.001)) // (on the back side, standing out of the cupboards)
    expect(boxes.filter((b) => b.c === 'metal' && b.z0 > body.z1)).toHaveLength(2) // (and the only things at the front are the two legs under the overhang)
  })

  it('has a corner desk top that covers the back and the left side, with the front-right corner open', () => {
    const at = (x, z) => coveredAbove('corner-desk', 0.74, x, z)
    expect(at(0.7, -0.6)).toBe(true) // back right
    expect(at(-0.7, -0.6)).toBe(true) // back left
    expect(at(-0.7, 0.6)).toBe(true) // front left
    expect(at(0.5, 0.5)).toBe(false) // front right: open
    const plan = piece('corner-desk').plan
    const outline = plan.find((s) => s.k === 'line' && s.closed && s.fill === 'light')
    expect(outline.pts).toHaveLength(12) // (an L: six corners)
  })

  it('has a bathtub that is hollow: a low floor inside four walls, and the tap at the -x end', () => {
    const boxes = parts('bathtub')
    const high = (x, z) => Math.max(0, ...boxes.filter((b) => b.x0 <= x && x <= b.x1 && b.z0 <= z && z <= b.z1).map((b) => b.y1))
    expect(high(0, 0)).toBeLessThan(0.2) // the middle is the floor of the tub
    expect(high(0, -0.34)).toBeGreaterThan(0.45) // the back wall
    expect(high(0, 0.34)).toBeGreaterThan(0.45)
    expect(high(-0.82, 0.1)).toBeGreaterThan(0.45)
    expect(high(0.82, 0.1)).toBeGreaterThan(0.45)
    const taps = boxes.filter((b) => b.c === 'metal' && b.y0 >= 0.45)
    expect(taps.length).toBeGreaterThan(0)
    expect(Math.max(...taps.map((b) => b.x0))).toBeLessThan(-0.6) // (all at the left end)
  })

  it('has a shower enclosure with a low tray, glass at the front (+z) and the right (+x), and the shower head in the back corner', () => {
    const boxes = parts('shower-enclosure')
    const glass = boxes.filter((b) => b.c === 'glass')
    expect(glass.some((b) => b.z0 > 0.4 && b.y1 > 1.9)).toBe(true) // the panel at +z
    expect(glass.some((b) => b.x0 > 0.4 && b.y1 > 1.9)).toBe(true) // the panel at +x
    expect(glass.every((b) => b.z0 > 0.4 || b.x0 > 0.4)).toBe(true) // (none on the other two sides, which are wall)
    const tray = boxes.find((b) => Math.abs(b.y0) < 1e-9 && b.y1 <= 0.12)
    expect(tray.x1 - tray.x0).toBeCloseTo(0.9, 6)
    const head = boxes.filter((b) => b.c === 'metal' && b.y0 > 1.8 && b.y1 < 1.95 && b.x1 < 0 && b.z1 < 0)
    expect(head.length).toBeGreaterThanOrEqual(1)
  })

  it('has utility shelving of four uprights and four shelves, all in metal', () => {
    const metal = parts('utility-shelving').filter((b) => b.c === 'metal')
    expect(metal.filter((b) => b.y1 - b.y0 > 1.7)).toHaveLength(4) // the uprights, floor to top
    const shelves = metal.filter((b) => b.y1 - b.y0 < 0.05 && b.x1 - b.x0 > 0.8)
    expect(shelves).toHaveLength(4)
    expect(new Set(shelves.map((b) => b.y0)).size).toBe(4)
  })

  it('draws the sink basin on the plan of the sink unit, and four burners on the cooker', () => {
    const rects = piece('sink-unit').plan.filter((s) => s.k === 'rect')
    expect(rects.length).toBeGreaterThanOrEqual(2) // the rim and the bowl
    expect(rects[0].x + rects[0].w).toBeLessThan(0.5) // (on the left half: room for the draining board)
    expect(piece('cooker').plan.filter((s) => s.k === 'circle')).toHaveLength(4)
    expect(piece('cooker').model.filter((part) => part.s === 'cyl' && part.c === 'metal' && part.y > 0.95)).toHaveLength(4)
  })

  it('sets the five-star base of the office chair on the floor, with the back at -z', () => {
    const boxes = parts('office-chair')
    expect(boxes.filter((b) => b.c === 'dark' && b.y0 < 0.1 && b.y1 < 0.11)).toHaveLength(5)
    const back = boxes.filter((b) => b.y1 >= 0.97) // (a padded back is drawn a little smaller than it looks, the puff brings it to 1 m)
    expect(back.length).toBeGreaterThan(0)
    back.forEach((b) => expect(b.z1).toBeLessThan(-0.1))
  })
})
