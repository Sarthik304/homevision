// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MAX_LAMPS, MAX_OFF, cleanOff, hasCeilingLight, lightSpot, pickLamps, readOff, reachOf, toHouse, withAll, withRoom, writeOff } from './roomLights'

const room = (id, extra = {}) => ({ id, name: id, x: 0, y: 0, width: 4, height: 3, level: 0, furniture: [], ...extra })
const fitting = (type, x, y, width = 0.4, depth = 0.4) => ({ id: `${type}-${x}-${y}`, type, x, y, width, depth })

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

describe('the rooms switched off, kept in this browser for each design', () => {
  it('starts with every room on, and keeps what was switched off for the design it was switched off in', () => {
    expect(readOff('d1')).toEqual([])
    expect(writeOff('d1', ['a', 'b'])).toBe(true)
    expect(writeOff('d2', ['c'])).toBe(true)
    expect(readOff('d1')).toEqual(['a', 'b'])
    expect(readOff('d2')).toEqual(['c'])
    expect(readOff('plan')).toEqual([])
  })

  it('forgets a design that has everything on, so nothing piles up', () => {
    writeOff('d1', ['a'])
    writeOff('d1', [])
    expect(JSON.parse(localStorage.getItem('homevision:roomlights'))).toEqual({})
  })

  it('keeps the lights of only the most recent designs', () => {
    for (let n = 0; n < 50; n += 1) writeOff(`d${n}`, ['a'])
    const kept = Object.keys(JSON.parse(localStorage.getItem('homevision:roomlights')))
    expect(kept).toHaveLength(40)
    expect(kept).toContain('d49')
    expect(kept).not.toContain('d0')
  })

  it('reads a damaged entry as "all on", and never throws', () => {
    localStorage.setItem('homevision:roomlights', 'not json')
    expect(readOff('d1')).toEqual([])
    localStorage.setItem('homevision:roomlights', '[1,2]')
    expect(readOff('d1')).toEqual([])
    localStorage.setItem('homevision:roomlights', JSON.stringify({ d1: 'a', d2: [{}, null, 'ok', 'ok', '', true] }))
    expect(readOff('d1')).toEqual([])
    expect(readOff('d2')).toEqual(['ok'])
  })

  it('says so when the browser will not keep it', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full')
    })
    expect(writeOff('d1', ['a'])).toBe(false)
  })

  it('keeps rooms whose id is a number, as the sample home\'s are, as well as ones whose id is text', () => {
    expect(cleanOff([1, 'a', 2, 1, NaN, null, {}])).toEqual([1, 'a', 2])
    expect(writeOff('d1', [3, 'b'])).toBe(true)
    expect(readOff('d1')).toEqual([3, 'b'])
    expect(withRoom([3], 4, false)).toEqual([3, 4])
    expect(withAll([1, 2], false)).toEqual([1, 2])
  })

  it('is cut down to a sensible number of rooms', () => {
    expect(cleanOff(Array.from({ length: 500 }, (_, i) => `r${i}`))).toHaveLength(MAX_OFF)
    expect(cleanOff('x')).toEqual([])
  })

  it('switches one room off and on, and all of them', () => {
    expect(withRoom([], 'a', false)).toEqual(['a'])
    expect(withRoom(['a'], 'a', false)).toEqual(['a'])
    expect(withRoom(['a', 'b'], 'a', true)).toEqual(['b'])
    expect(withAll(['a', 'b', 'a'], false)).toEqual(['a', 'b'])
    expect(withAll(['a', 'b'], true)).toEqual([])
  })
})

describe("where a room's light shines from", () => {
  it('is its ceiling light when it has one (the middle of them when it has more)', () => {
    const lit = room('a', { furniture: [fitting('ceiling-light', 1.8, 1.3)] })
    expect(hasCeilingLight(lit)).toBe(true)
    expect(lightSpot(lit).x).toBeCloseTo(0, 6) // (the middle of a 4 x 3 room)
    expect(lightSpot(lit).z).toBeCloseTo(0, 6)
    const two = room('b', { furniture: [fitting('ceiling-light', 0, 0), fitting('pendant-light', 3.6, 2.6)] })
    expect(lightSpot(two).x).toBeCloseTo(0, 6)
    expect(lightSpot(two).z).toBeCloseTo(0, 6)
    const corner = room('c', { furniture: [fitting('pendant-light', 0.8, 0.8)] })
    expect(lightSpot(corner).x).toBeCloseTo(-1, 6)
    expect(lightSpot(corner).z).toBeCloseTo(-0.5, 6)
  })

  it('is the middle of the room when it has no light fitting, and a fan or a chair does not count as one', () => {
    const plain = room('a', { furniture: [fitting('ceiling-fan', 0, 0), fitting('chair', 1, 1)] })
    expect(hasCeilingLight(plain)).toBe(false)
    expect(hasCeilingLight(room('b', { furniture: undefined }))).toBe(false)
    expect(lightSpot(plain)).toEqual({ x: 0, z: 0 })
  })

  it('is the middle of the bigger arm of an L-shaped room, not the notch', () => {
    const l = room('l', { shape: 'L', width: 6, height: 4, notchWidth: 3, notchHeight: 2 })
    const spot = lightSpot(l)
    // (the arm down the left is 3 wide and 4 tall, so its middle is 1.5 and 2 from the corner: -1.5 and 0 from the room's middle)
    expect(spot.x).toBeCloseTo(-1.5, 6)
    expect(spot.z).toBeCloseTo(0, 6)
  })

  it("moves with the room: its place on the plan, and its turn about its middle", () => {
    expect(toHouse(room('a', { x: 10, y: 5 }), { x: 0, z: 0 })).toEqual({ x: 12, z: 6.5 })
    const turned = toHouse(room('a', { x: 0, y: 0, width: 4, height: 4, rotation: 90 }), { x: 1, z: 0 })
    expect(turned.x).toBeCloseTo(2, 6)
    expect(turned.z).toBeCloseTo(3, 6) // (a quarter turn takes "1 to the right" to "1 down")
  })

  it('reaches across the room and a little beyond', () => {
    expect(reachOf(room('a', { width: 6, height: 8 }))).toBe(6)
  })
})

describe('which rooms get a real light', () => {
  const rooms = [room('small', { width: 2, height: 2 }), room('big', { width: 8, height: 5 }), room('mid', { width: 4, height: 4 }), room('upstairs', { width: 9, height: 9, level: 1 })]

  it('is the biggest rooms that are on, no more than the limit, whichever floor', () => {
    expect(pickLamps(rooms, [], 2).map((l) => l.id)).toEqual(['upstairs', 'big'])
    expect(pickLamps(rooms, [], 10).map((l) => l.id)).toEqual(['upstairs', 'big', 'mid', 'small'])
    expect(pickLamps(rooms, [], 0)).toEqual([])
  })

  it('leaves out the rooms that are switched off', () => {
    expect(pickLamps(rooms, ['big', 'upstairs'], 3).map((l) => l.id)).toEqual(['mid', 'small'])
    expect(pickLamps(rooms, rooms.map((r) => r.id), 3)).toEqual([])
  })

  it('puts the floor being walked first', () => {
    expect(pickLamps(rooms, [], 2, 0).map((l) => l.id)).toEqual(['big', 'mid'])
    expect(pickLamps(rooms, [], 1, 1).map((l) => l.id)).toEqual(['upstairs'])
  })

  it('says where each light is, how far it reaches and on which floor', () => {
    const [lamp] = pickLamps([room('a', { x: 2, y: 1, level: 1 })], [], 1)
    expect(lamp).toEqual({ id: 'a', level: 1, x: 4, z: 2.5, reach: 3.5 })
  })

  it('allows fewer on a phone than on a laptop', () => {
    expect(MAX_LAMPS.phone).toBeLessThan(MAX_LAMPS.laptop)
    expect(MAX_LAMPS.phone).toBeGreaterThan(0)
  })
})
