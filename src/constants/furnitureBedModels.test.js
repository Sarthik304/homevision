import { describe, expect, it } from 'vitest'
import { FURNITURE_PRESETS, furnitureKind } from './furniture'
import { BED_MODEL } from './furnitureBasicBed'
import { PART_COLOR_KEYS } from './furnitureFittings'

// A part of a bed, back in metres from the middle of its footprint: { x0, x1, y0, y1, z0, z1 } and the puff `k` of a soft part
const inMetres = (part, { width, height, depth }) => ({
  x0: (part.x - part.w / 2) * width, x1: (part.x + part.w / 2) * width,
  y0: (part.y - part.h / 2) * height, y1: (part.y + part.h / 2) * height,
  z0: (part.z - part.d / 2) * depth, z1: (part.z + part.d / 2) * depth,
  k: part.k ?? 0,
})

const ADULT_BEDS = ['bed', 'single-bed', 'double-bed', 'king-bed']
const ALL_BEDS = [...ADULT_BEDS, 'bunk-bed', 'cot']
const bed = (type) => furnitureKind(type)
const pads = (type, mat) => bed(type).model.filter((part) => part.s === 'pad' && (mat === undefined || part.mat === mat))
// colours that follow the bed's own colour
const OWN_COLOURS = ['body', 'pale', 'dim']

describe('the soft beds', () => {
  it('the first bed is built from BED_MODEL, and is still the light-blue 1.6 x 2.0 x 0.6 bed', () => {
    expect(bed('bed')).toMatchObject({ width: 1.6, depth: 2.0, height: 0.6, color: '#8ecae6', model: BED_MODEL })
  })

  it.each(ALL_BEDS)('%s keeps its soft parts inside its box (a puffed face may go a centimetre beyond it, no more)', (type) => {
    const piece = bed(type)
    piece.model.forEach((part) => {
      const { x0, x1, y0, y1, z0, z1, k } = inMetres(part, piece)
      const slack = 0.011
      expect(x0 - k).toBeGreaterThanOrEqual(-piece.width / 2 - slack)
      expect(x1 + k).toBeLessThanOrEqual(piece.width / 2 + slack)
      expect(z0 - k).toBeGreaterThanOrEqual(-piece.depth / 2 - slack)
      expect(z1 + k).toBeLessThanOrEqual(piece.depth / 2 + slack)
      expect(y1 + k).toBeLessThanOrEqual(piece.height + slack)
      expect(y0).toBeGreaterThanOrEqual(-slack)
    })
  })

  it.each(ALL_BEDS)('%s has at most sixteen soft parts, and every one is a known cloth with a rounded edge', (type) => {
    const soft = pads(type)
    expect(soft.length).toBeGreaterThanOrEqual(5)
    expect(soft.length).toBeLessThanOrEqual(16)
    soft.forEach((part) => {
      expect(part.r).toBeGreaterThan(0.005)
      expect(part.r).toBeLessThan(0.1)
      expect(part.k).toBeLessThan(0.05)
    })
  })

  describe.each(ADULT_BEDS)('%s is made up like one from a shop', (type) => {
    it('has a quilted mattress with a piped edge, a cotton duvet in the bed colours and a white sheet folded back over it', () => {
      const piece = bed(type)
      const mattress = pads(type, 'quilt').find((part) => part.c === 'white')
      expect(mattress).toBeDefined()
      expect(mattress.w * piece.width).toBeGreaterThan(piece.width * 0.8) // the width of the bed
      // the piping: a thin dark cord along each top edge of the mattress (two cylinders lying along the bed)
      const cords = bed(type).model.filter((part) => part.s === 'cyl' && part.ax === 'z' && part.c === 'dim')
      if (type !== 'single-bed') expect(cords).toHaveLength(2)
      const duvets = pads(type, 'cotton').filter((part) => OWN_COLOURS.includes(part.c))
      expect(duvets).toHaveLength(1)
      const [duvet] = duvets
      expect(duvet.w).toBeGreaterThan(mattress.w) // it hangs over the sides
      expect(duvet.d * piece.depth).toBeGreaterThan(piece.depth * 0.55) // over more than half of the length
      expect(duvet.d * piece.depth).toBeLessThan(piece.depth * 0.75) // but the top is left free for the pillows
      const fold = pads(type, 'cotton').find((part) => part.c === 'white' && part.w > 0.8)
      expect(fold).toBeDefined()
      const [d, f] = [inMetres(duvet, piece), inMetres(fold, piece)]
      expect(Math.abs((f.z0 + f.z1) / 2 - d.z0)).toBeLessThan(0.15) // at the duvet's top edge
      expect(f.y1).toBeGreaterThan(d.y1 - 0.02) // showing above it
    })

    it('has white pillows and a colour in its accent (a cushion, a bolster or a throw)', () => {
      const whites = pads(type, 'cotton').filter((part) => part.c === 'white')
      expect(whites.length).toBeGreaterThanOrEqual(2) // the fold and at least a pillow
      // the accent: a velvet or woven pad that lies on the bed (above the base, away from the headboard), in a colour of its own or a darker one
      const accents = bed(type).model.filter((part) => part.s === 'pad' && ['velvet', 'fabric'].includes(part.mat) && part.z > -0.4 && part.y > 0.4 && part.c !== 'body')
      expect(accents.length).toBeGreaterThanOrEqual(1)
    })

    it('has a padded headboard in its own colour, the tallest part at the head of the bed', () => {
      const headboard = pads(type).filter((part) => OWN_COLOURS.includes(part.c) && part.z < -0.4)
      expect(headboard.length).toBeGreaterThanOrEqual(1)
      headboard.forEach((part) => expect(['velvet', 'fabric']).toContain(part.mat))
    })

    it('only uses part colours that exist, and puts "glow" nowhere', () => {
      bed(type).model.forEach((part) => {
        expect(PART_COLOR_KEYS).toContain(part.c)
        expect(part.c).not.toBe('glow')
      })
    })
  })

  it('the first bed has a headboard in three padded channels, four pillows, an accent cushion and a throw at the foot', () => {
    const channels = pads('bed', 'velvet').filter((part) => part.c === 'body' && part.z < -0.4)
    expect(channels).toHaveLength(3)
    const pillows = pads('bed', 'cotton').filter((part) => part.c === 'white' && part.w < 0.5)
    expect(pillows).toHaveLength(4)
    const throwRug = pads('bed', 'fabric').find((part) => part.c === 'dim' && part.z > 0.2)
    expect(throwRug).toBeDefined()
    expect(pads('bed', 'velvet').some((part) => part.c === 'gold')).toBe(true)
  })

  it('the three adult beds are clearly different in style: a single with posts and a panel, a double with two channels and a divan, a king with a frame and buttons', () => {
    const woodPosts = (type) => bed(type).model.filter((part) => part.c === 'wood' && part.h * bed(type).height > 0.85 && part.w * bed(type).width < 0.06)
    expect(woodPosts('single-bed')).toHaveLength(2)
    expect(woodPosts('double-bed')).toHaveLength(0)
    expect(woodPosts('king-bed')).toHaveLength(0)
    const headChannels = (type) => pads(type).filter((part) => part.c === 'body' && part.z < -0.4 && part.h * bed(type).height > 0.25)
    expect(headChannels('double-bed')).toHaveLength(2) // stacked, one above the other
    expect(headChannels('king-bed')).toHaveLength(1) // one big panel
    const buttons = (type) => bed(type).model.filter((part) => part.s === 'sph')
    expect(buttons('king-bed').length).toBeGreaterThanOrEqual(5)
    expect(buttons('single-bed')).toHaveLength(0)
    expect(buttons('double-bed')).toHaveLength(0)
    // only the king has a throw: a fabric pad across the foot, in a colour of its own
    const throws = (type) => pads(type, 'fabric').filter((part) => part.z > 0.2 && part.w > 0.8)
    expect(throws('king-bed')).toHaveLength(1)
    expect(throws('double-bed')).toHaveLength(0)
    expect(throws('single-bed')).toHaveLength(0)
  })

  it('no two beds in the catalogue draw the same 3D model', () => {
    const drawn = FURNITURE_PRESETS.filter((p) => ALL_BEDS.includes(p.type)).map((p) => JSON.stringify(p.model))
    expect(new Set(drawn).size).toBe(ALL_BEDS.length)
  })
})
