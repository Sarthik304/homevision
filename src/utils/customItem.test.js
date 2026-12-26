import { describe, expect, it } from 'vitest'
import { CUSTOM_LIMITS, MAX_CUSTOM_NAME, checkCustomItem, cleanCustomName, tooBigForRoom } from './customItem'
import { CUSTOM_COLOR } from '../constants/furnitureExtras'
import { METERS_PER_FOOT } from './units'

const values = (extra = {}) => ({ name: 'Our sofa', width: '2.1', depth: '0.95', height: '0.85', ...extra })

describe('cleanCustomName', () => {
  it('trims, squeezes spaces and keeps a name to its length', () => {
    expect(cleanCustomName('  Our   big  sofa ')).toBe('Our big sofa')
    expect(cleanCustomName('x'.repeat(100))).toHaveLength(MAX_CUSTOM_NAME)
    expect(cleanCustomName(undefined)).toBe('')
  })
})

describe('checkCustomItem', () => {
  it('turns what was typed into a piece, in metres, whatever unit it was typed in', () => {
    const m = checkCustomItem(values(), 'm')
    expect(m).toEqual({ ok: true, item: { type: 'custom', label: 'Our sofa', width: 2.1, depth: 0.95, height: 0.85, color: CUSTOM_COLOR } })
    const ft = checkCustomItem(values({ width: '7', depth: '3', height: '2.5' }), 'ft')
    expect(ft.item.width).toBeCloseTo(7 * METERS_PER_FOOT, 3)
    expect(ft.item.depth).toBeCloseTo(3 * METERS_PER_FOOT, 3)
    const inches = checkCustomItem(values({ width: '84', depth: '36', height: '30' }), 'in')
    expect(inches.item.width).toBeCloseTo(84 * 0.0254, 3)
  })

  it('takes a comma for a decimal point, and leaves the name tidy', () => {
    expect(checkCustomItem(values({ name: '  Cot  ', width: '1,2' }), 'm').item).toMatchObject({ label: 'Cot', width: 1.2 })
  })

  it('asks for a name', () => {
    const result = checkCustomItem(values({ name: '   ' }), 'm')
    expect(result.ok).toBe(false)
    expect(result.errors.name).toMatch(/name/i)
    expect(Object.keys(result.errors)).toEqual(['name'])
  })

  it('says what is wrong with each size: empty, not a number, too small, too big', () => {
    const result = checkCustomItem({ name: 'Box', width: '', depth: 'abc', height: '0.01' }, 'm')
    expect(result.ok).toBe(false)
    expect(result.errors.width).toMatch(/width in m/)
    expect(result.errors.depth).toMatch(/not a number/)
    expect(result.errors.height).toMatch(/between 0\.2m and 4\.0m/)
    expect(checkCustomItem(values({ width: '11' }), 'm').errors.width).toMatch(/between 0\.2m and 10\.0m/)
    expect(checkCustomItem(values({ height: '5' }), 'm').errors.height).toMatch(/height has to be between/)
  })

  it('words the limits in the unit of the plan', () => {
    expect(checkCustomItem(values({ width: '40' }), 'ft').errors.width).toMatch(/between 0\.66ft and 32\.81ft/)
  })

  it('accepts the smallest and the biggest sizes, and nothing beyond', () => {
    const { min, max } = CUSTOM_LIMITS.width
    expect(checkCustomItem(values({ width: String(min) }), 'm').ok).toBe(true)
    expect(checkCustomItem(values({ width: String(max) }), 'm').ok).toBe(true)
    expect(checkCustomItem(values({ width: String(max + 0.1) }), 'm').ok).toBe(false)
    expect(checkCustomItem(values({ width: '-1' }), 'm').ok).toBe(false)
    expect(checkCustomItem(values({ width: '1e3' }), 'm').ok).toBe(false)
  })
})

describe('tooBigForRoom', () => {
  const room = { width: 3, height: 4 }
  it('is false when it fits, in either direction', () => {
    expect(tooBigForRoom({ width: 2, depth: 1 }, room)).toBe(false)
    expect(tooBigForRoom({ width: 3.9, depth: 2.9 }, room)).toBe(false) // (turned a quarter it fits)
  })
  it('is true when it fits neither way round', () => {
    expect(tooBigForRoom({ width: 4.5, depth: 1 }, room)).toBe(true)
    expect(tooBigForRoom({ width: 3.5, depth: 3.5 }, room)).toBe(true)
  })
})
