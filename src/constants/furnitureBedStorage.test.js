import { describe, expect, it } from 'vitest'
import { BED_STORAGE } from './furnitureBedStorage'
import { FURNITURE_PRESETS, furnitureKind } from './furniture'
import { searchFurniture } from '../utils/furnitureSearch'

// every piece asked for, in order: [type, label, width, depth, height, category]
const BEDROOM = 'Bedroom'
const STORAGE = 'Storage & shelves'
const WANTED = [
  ['single-bed', 'Single bed', 0.95, 2.05, 0.9, BEDROOM],
  ['double-bed', 'Double bed', 1.5, 2.05, 0.95, BEDROOM],
  ['king-bed', 'King bed', 1.8, 2.1, 0.95, BEDROOM],
  ['bunk-bed', 'Bunk bed', 0.97, 2.07, 1.7, BEDROOM],
  ['cot', 'Cot', 0.7, 1.3, 0.95, BEDROOM],
  ['bedside-table', 'Bedside table', 0.4, 0.4, 0.5, BEDROOM],
  ['chest-of-drawers', 'Chest of drawers', 0.8, 0.45, 1.05, BEDROOM],
  ['dressing-table', 'Dressing table', 1.0, 0.45, 1.5, BEDROOM],
  ['sliding-wardrobe', 'Sliding-door wardrobe', 2.0, 0.62, 2.3, BEDROOM],
  ['clothes-rail', 'Clothes rail', 1.0, 0.5, 1.7, BEDROOM],
  ['storage-bench', 'Storage bench', 1.0, 0.4, 0.45, BEDROOM],
  ['toy-box', 'Toy storage', 1.0, 0.35, 0.65, BEDROOM],
  ['tall-bookcase', 'Tall bookcase', 0.8, 0.28, 2.0, STORAGE],
  ['low-bookcase', 'Low bookcase', 0.8, 0.28, 1.05, STORAGE],
  ['cube-shelf', 'Cube shelf', 0.77, 0.39, 1.47, STORAGE],
  ['sideboard', 'Sideboard', 1.6, 0.4, 0.8, STORAGE],
  ['display-cabinet', 'Display cabinet', 0.8, 0.4, 1.8, STORAGE],
  ['shoe-cabinet', 'Shoe cabinet', 0.8, 0.3, 1.1, STORAGE],
  ['open-shelving', 'Open shelving', 0.9, 0.4, 1.8, STORAGE],
]

const piece = (type) => BED_STORAGE.find((p) => p.type === type)
const top = (part) => part.y + part.h / 2
const bottom = (part) => part.y - part.h / 2
// how high a part reaches, its soft puff included (a pad's `k` is in metres, the rest in fractions of the piece)
const reach = (part, height) => top(part) + (part.k ?? 0) / height

describe('the bedroom and storage pieces', () => {
  it('are the nineteen asked for, in order, with the sizes and groups of a real home', () => {
    expect(BED_STORAGE.map((p) => [p.type, p.label, p.width, p.depth, p.height, p.category])).toEqual(WANTED)
  })

  it('are all in the catalogue, found by their type', () => {
    BED_STORAGE.forEach((p) => expect(furnitureKind(p.type)).toBe(p))
    expect(FURNITURE_PRESETS.filter((p) => BED_STORAGE.includes(p))).toHaveLength(BED_STORAGE.length)
  })

  it('stand on the floor and are in the way of a door: none is fixed to a wall or ceiling, none can be walked over', () => {
    BED_STORAGE.forEach((p) => {
      expect(p.mount).toBeUndefined()
      expect(p.blocks).not.toBe(false)
      expect(p.round).toBeUndefined()
    })
  })

  it('have plain generic names: a lower-case description, no capitalised product-style word, no digits or marks', () => {
    BED_STORAGE.forEach((p) => {
      expect(p.label).toMatch(/^[A-Z][a-z]+( [a-z]+| of [a-z]+)*$|^Sliding-door wardrobe$/)
      p.keywords.forEach((word) => expect(word).toMatch(/^[a-z ]+$/))
      expect(p.keywords.length).toBeGreaterThanOrEqual(4)
      expect(p.keywords.length).toBeLessThanOrEqual(10)
    })
  })

  it('give every piece a name and a type no other piece in the whole catalogue has', () => {
    BED_STORAGE.forEach((p) => {
      expect(FURNITURE_PRESETS.filter((other) => other.type === p.type)).toHaveLength(1)
      expect(FURNITURE_PRESETS.filter((other) => other.label === p.label)).toHaveLength(1)
    })
  })

  it('draw each piece with a few simple shapes and at most thirty 3D parts (sixteen of them soft), none of them a light', () => {
    BED_STORAGE.forEach((p) => {
      expect(p.plan.length).toBeGreaterThanOrEqual(2)
      expect(p.plan.length).toBeLessThanOrEqual(7)
      expect(p.model.length).toBeGreaterThanOrEqual(6)
      expect(p.model.length).toBeLessThanOrEqual(30)
      expect(p.model.filter((part) => part.s === 'pad').length).toBeLessThanOrEqual(16)
      p.model.forEach((part) => expect(part.c).not.toBe('glow'))
    })
  })

  it('rest on the floor and fill the height they are given: a part starts at the bottom, and one reaches the top', () => {
    BED_STORAGE.forEach((p) => {
      expect(Math.min(...p.model.map(bottom))).toBeCloseTo(0, 3)
      expect(Math.max(...p.model.map((part) => reach(part, p.height)))).toBeCloseTo(1, 2)
    })
  })

  describe('the beds', () => {
    it.each(['single-bed', 'double-bed', 'king-bed', 'bunk-bed'])('%s has its tallest part at the back, a headboard (or posts), with a mattress in front of it', (type) => {
      const model = piece(type).model
      const tallest = model.filter((part) => reach(part, piece(type).height) > 0.995)
      expect(tallest.length).toBeGreaterThan(0)
      if (type !== 'bunk-bed') tallest.forEach((part) => expect(part.z).toBeLessThan(-0.4))
      expect(model.filter((part) => part.c === 'cream' || part.c === 'white').length).toBeGreaterThanOrEqual(2) // a mattress and a pillow, or two mattresses
    })

    it('have the pillows near the headboard: one for a single, two for a double, and four for a king (two large, two smaller)', () => {
      // a pillow is a white cotton pad; the sheet folded back over the duvet is one too, but it runs most of the bed's width
      const pillows = (type) => piece(type).model.filter((part) => part.s === 'pad' && part.mat === 'cotton' && part.c === 'white' && part.w < 0.8)
      expect(pillows('single-bed')).toHaveLength(1)
      expect(pillows('double-bed')).toHaveLength(2)
      expect(pillows('king-bed')).toHaveLength(4)
      ;['single-bed', 'double-bed', 'king-bed'].forEach((type) => pillows(type).forEach((part) => expect(part.z).toBeLessThan(-0.2)))
    })

    it('get wider from single to double to king, at the same length (give or take a little)', () => {
      expect(piece('single-bed').width).toBeLessThan(piece('double-bed').width)
      expect(piece('double-bed').width).toBeLessThan(piece('king-bed').width)
      expect(Math.abs(piece('king-bed').depth - piece('double-bed').depth)).toBeLessThanOrEqual(0.1)
    })

    it('make a bunk bed of two mattresses one above the other, with a ladder at the foot end', () => {
      const bunk = piece('bunk-bed')
      const mattresses = bunk.model.filter((part) => part.c === 'cream').sort((a, b) => a.y - b.y)
      expect(mattresses).toHaveLength(2)
      mattresses.forEach((part) => expect(part.s).toBe('pad'))
      expect(mattresses[1].y - mattresses[0].y).toBeGreaterThan(0.3 / bunk.height)
      const covers = bunk.model.filter((part) => part.s === 'pad' && part.c === 'body') // a cover in the bunk's colour on each bunk
      expect(covers).toHaveLength(2)
      const posts = bunk.model.filter((part) => part.h > 0.99 && part.w < 0.1)
      expect(posts).toHaveLength(4)
      const ladder = bunk.model.filter((part) => part.z > 0.45 && part.d < 0.03 && part.c === 'dim')
      expect(ladder.length).toBeGreaterThanOrEqual(3)
    })

    it('make a cot with bars all round and a mattress inside, with a soft bumper along each side and across each end, and a small blanket', () => {
      const cot = piece('cot')
      const bars = cot.model.filter((part) => part.c === 'dim' && part.h > 0.3)
      expect(bars.length).toBeGreaterThanOrEqual(4)
      expect(cot.model.some((part) => part.c === 'white' && part.w > 0.8)).toBe(true)
      expect(cot.model.filter((part) => part.s === 'pad' && part.c === 'pale')).toHaveLength(4) // the bumpers
      expect(cot.model.filter((part) => part.s === 'pad' && part.mat === 'quilt')).toHaveLength(2) // the mattress and the blanket
    })

    it('give the storage bench a padded lid', () => {
      const lid = piece('storage-bench').model.find((part) => part.s === 'pad')
      expect(lid).toBeDefined()
      expect(lid.y).toBeGreaterThan(0.85) // up at the top
      expect(lid.w).toBeGreaterThan(0.9) // and the width of the bench
    })
  })

  describe('the details that make each piece what it is', () => {
    it('keeps the dressing table top at 0.75 m, with a mirror standing at the back that rises above it', () => {
      const table = piece('dressing-table')
      const topBoard = table.model.find((part) => Math.abs(top(part) * table.height - 0.75) < 0.001 && part.w > 0.99)
      expect(topBoard).toBeDefined()
      const mirror = table.model.find((part) => part.c === 'glass')
      expect(mirror.z).toBeLessThan(-0.3)
      expect(top(mirror) * table.height).toBeGreaterThan(1.4)
      expect(bottom(mirror) * table.height).toBeGreaterThan(0.75)
    })

    it('gives the chest of drawers four or five drawer fronts, each with a handle', () => {
      const chest = piece('chest-of-drawers')
      const handles = chest.model.filter((part) => part.c === 'metal')
      expect(handles.length).toBeGreaterThanOrEqual(4)
      expect(handles.length).toBeLessThanOrEqual(5)
      handles.forEach((part) => expect(part.z).toBeGreaterThan(0.4)) // (on the front)
    })

    it('gives the sliding wardrobe two doors with a gap between them and a handle on each', () => {
      const wardrobe = piece('sliding-wardrobe')
      const doors = wardrobe.model.filter((part) => part.c === 'body' && part.h > 0.9 && part.w > 0.4)
      expect(doors).toHaveLength(2)
      expect(doors[0].x * doors[1].x).toBeLessThan(0) // one each side of the middle
      expect(wardrobe.model.some((part) => part.c === 'dark' && part.w < 0.02 && part.h > 0.9)).toBe(true) // the gap line
      expect(wardrobe.model.filter((part) => part.c === 'metal')).toHaveLength(2)
    })

    it('hangs a few clothes from the rail, over a shelf at the bottom', () => {
      const rail = piece('clothes-rail')
      const clothes = rail.model.filter((part) => ['blue', 'cream', 'red', 'pale', 'green'].includes(part.c))
      expect(clothes.length).toBeGreaterThanOrEqual(3)
      clothes.forEach((part) => expect(bottom(part)).toBeGreaterThan(0.3))
      expect(rail.model.some((part) => part.c === 'wood' && part.y < 0.2 && part.w > 0.8)).toBe(true)
    })

    it('keeps the toy storage bins in red, blue and green', () => {
      const colours = new Set(piece('toy-box').model.map((part) => part.c))
      ;['red', 'blue', 'green'].forEach((colour) => expect(colours.has(colour)).toBe(true))
    })

    it('gives the tall bookcase five shelves between its two sides, and the low one fewer', () => {
      const shelves = (type) => piece(type).model.filter((part) => part.c === 'pale' && part.w > 0.9 && part.h < 0.05 && top(part) < 0.99)
      expect(shelves('tall-bookcase')).toHaveLength(5)
      expect(shelves('low-bookcase').length).toBeGreaterThanOrEqual(2)
      expect(shelves('low-bookcase').length).toBeLessThan(shelves('tall-bookcase').length)
    })

    it('makes the cube shelf a grid two across and four high', () => {
      const shelf = piece('cube-shelf')
      const boards = shelf.model.filter((part) => part.w > 0.9 && part.h < 0.03) // the five horizontal boards
      expect(boards).toHaveLength(5)
      const uprights = shelf.model.filter((part) => part.h > 0.99 && part.w < 0.05) // two sides and the one between the columns
      expect(uprights).toHaveLength(3)
    })

    it('shows the display cabinet shelves in glass', () => {
      const glass = piece('display-cabinet').model.filter((part) => part.c === 'glass')
      expect(glass.length).toBeGreaterThanOrEqual(3)
    })

    it('puts a handle on each of the four sideboard doors, and legs under it', () => {
      const sideboard = piece('sideboard')
      expect(sideboard.model.filter((part) => part.c === 'dark')).toHaveLength(4)
      expect(sideboard.model.filter((part) => part.c === 'wood' && top(part) * sideboard.height <= 0.16)).toHaveLength(4)
    })

    it('stacks three flaps down the front of the shoe cabinet', () => {
      const flaps = piece('shoe-cabinet').model.filter((part) => part.c === 'body' && part.w > 0.9)
      expect(flaps).toHaveLength(3)
    })

    it('builds the open shelving from four posts and four shelves', () => {
      const shelving = piece('open-shelving').model
      expect(shelving.filter((part) => part.c === 'metal')).toHaveLength(4)
      expect(shelving.filter((part) => part.c === 'body' && part.w > 0.9)).toHaveLength(4)
    })
  })

  describe('finding them by typing', () => {
    const found = (query) => searchFurniture(FURNITURE_PRESETS, query).map((p) => p.label)

    it('finds each piece first when its own name is typed', () => {
      BED_STORAGE.forEach((p) => expect(found(p.label)[0]).toBe(p.label))
    })

    it('finds the plain Bed before the new beds when "bed" is typed, and the Cot before beds that mention cots', () => {
      expect(found('bed')[0]).toBe('Bed')
      expect(found('cot')[0]).toBe('Cot')
    })

    it('finds the pieces by other names a person would type', () => {
      expect(found('bunk')[0]).toBe('Bunk bed')
      expect(found('crib')).toContain('Cot')
      expect(found('nightstand')).toContain('Bedside table')
      expect(found('vanity')).toContain('Dressing table')
      expect(found('showcase')).toContain('Display cabinet')
      expect(found('shoe rack')[0]).toBe('Shoe cabinet')
      expect(found('bookshelf')).toEqual(expect.arrayContaining(['Tall bookcase', 'Low bookcase']))
    })

    it('types the plain Wardrobe first, ahead of the sliding-door one', () => {
      const labels = found('wardrobe')
      expect(labels.indexOf('Wardrobe')).toBeLessThan(labels.indexOf('Sliding-door wardrobe'))
    })
  })
})
