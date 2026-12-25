import { describe, expect, it } from 'vitest'
import { ROOM_KINDS, kindSize, kindSizeText, uniqueRoomName } from './roomKinds'

const kind = (key) => ROOM_KINDS.find((k) => k.key === key)

describe('room kinds', () => {
  it('offers living room, bedroom, kitchen and toilet', () => {
    expect(ROOM_KINDS.map((k) => k.name)).toEqual(['Living room', 'Bedroom', 'Kitchen', 'Toilet'])
  })

  it('gives whole-number sizes in the unit the plan is in', () => {
    expect(kindSizeText(kind('bedroom'), 'ft')).toBe('12 × 12 ft')
    expect(kindSizeText(kind('bedroom'), 'm')).toBe('3.5 × 3.5 m')
    expect(kindSizeText(kind('toilet'), 'ft')).toBe('5 × 7 ft')
    expect(kindSizeText(kind('living'), 'm')).toBe('5 × 4 m')
  })

  it('gives the size in metres, which is how plans are stored', () => {
    const [w, h] = kindSize(kind('living'), 'ft')
    expect(w).toBeCloseTo(15 * 0.3048, 6)
    expect(h).toBeCloseTo(12 * 0.3048, 6)
    expect(kindSize(kind('kitchen'), 'm')).toEqual([3, 3])
  })

  it('every kind is a sensible size: bigger than a minimum room, smaller than a hall', () => {
    ROOM_KINDS.forEach((k) => {
      ;['m', 'ft', 'yd', 'in'].forEach((unit) => {
        const [w, h] = kindSize(k, unit)
        expect(Math.min(w, h)).toBeGreaterThanOrEqual(1.4)
        expect(Math.max(w, h)).toBeLessThanOrEqual(6)
      })
    })
  })
})

describe('uniqueRoomName', () => {
  it('keeps a name that is free, and numbers the next ones', () => {
    expect(uniqueRoomName('Bedroom', [])).toBe('Bedroom')
    expect(uniqueRoomName('Bedroom', [{ name: 'Bedroom' }])).toBe('Bedroom 2')
    expect(uniqueRoomName('Bedroom', [{ name: 'Bedroom' }, { name: 'Bedroom 2' }])).toBe('Bedroom 3')
    expect(uniqueRoomName('Bedroom', [{ name: 'Bedroom' }, { name: 'Bedroom 3' }])).toBe('Bedroom 2')
  })
})
