// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { ARROW, addPlanKey, cleanNorth, northText, scaleBar } from './planKey'
import { fromStoredPlan, toStoredPlan } from './storedPlan'

describe('cleanNorth', () => {
  it('keeps whole degrees from 0 to 359, turns any other angle into one of them, and says "not set" for what is not a number', () => {
    expect(cleanNorth(0)).toBe(0)
    expect(cleanNorth(40)).toBe(40)
    expect(cleanNorth(359.6)).toBe(0)
    expect(cleanNorth(360)).toBe(0)
    expect(cleanNorth(-90)).toBe(270)
    expect(cleanNorth(725)).toBe(5)
    ;[null, undefined, NaN, Infinity, '40', {}, []].forEach((value) => expect(cleanNorth(value)).toBeNull())
  })
})

describe('northText', () => {
  it('says it in words', () => {
    expect(northText(null)).toBe('Not set yet')
    expect(northText(0)).toBe('0° — north points up')
    expect(northText(90)).toBe('90° — north points to the right')
    expect(northText(180)).toBe('180° — north points down')
    expect(northText(270)).toBe('270° — north points to the left')
    expect(northText(40)).toBe('40° — north points roughly to the top right')
    expect(northText(350)).toBe('350° — north points roughly up')
  })
})

describe('scaleBar', () => {
  // 20 px a metre is the editor at 100%
  it('picks the longest round length that fits, in the display unit', () => {
    expect(scaleBar(60, 'm', 110)).toMatchObject({ label: '1 m', px: 60 }) // 110 px is 1.83 m
    expect(scaleBar(20, 'm', 110)).toMatchObject({ label: '5 m', px: 100 })
    expect(scaleBar(20, 'ft', 110)).toMatchObject({ label: '10 ft' })
    expect(scaleBar(60, 'ft', 110)).toMatchObject({ label: '5 ft' })
    expect(scaleBar(200, 'm', 110)).toMatchObject({ label: '0.5 m', px: 100 })
    expect(scaleBar(20, 'in', 110)).toMatchObject({ label: '200 in' })
    expect(scaleBar(20, 'yd', 110)).toMatchObject({ label: '5 yd' })
  })

  it('is as long, in pixels, as that length really is on the plan', () => {
    const bar = scaleBar(37.3, 'ft', 400)
    expect(bar.label).toBe('20 ft')
    expect(bar.px).toBeCloseTo(20 * 0.3048 * 37.3, 6)
  })

  it('never gets longer than there is room for, nor much shorter than half of it, at any zoom', () => {
    ;['m', 'yd', 'ft', 'in'].forEach((unit) => {
      for (let pxPerMetre = 4; pxPerMetre <= 70; pxPerMetre *= 1.13) {
        const bar = scaleBar(pxPerMetre, unit, 110)
        expect(bar.px).toBeLessThanOrEqual(110 + 1e-9)
        expect(bar.px).toBeGreaterThan(110 * 0.4)
      }
    })
  })

  it('has nothing to show for a scale that makes no sense', () => {
    expect(scaleBar(0, 'm', 110)).toBeNull()
    expect(scaleBar(20, 'm', 0)).toBeNull()
    expect(scaleBar(NaN, 'm', 110)).toBeNull()
  })
})

describe('the arrow', () => {
  it('points up, with its tip the highest point', () => {
    expect(ARROW[0]).toEqual([0, -1])
    expect(Math.min(...ARROW.map(([, y]) => y))).toBe(-1)
  })
})

describe('addPlanKey', () => {
  const colors = { text: '#000', muted: '#666', background: '#fff' }
  const fakeCanvas = () => {
    const calls = []
    const ctx = new Proxy({}, { get: (_, name) => (name === 'measureText' ? () => ({ width: 10 }) : (...args) => calls.push([name, ...args])), set: () => true })
    return { calls, canvas: { width: 0, height: 0, getContext: () => ctx } }
  }

  const draw = (north) => {
    const made = fakeCanvas()
    const original = document.createElement
    document.createElement = (tag) => (tag === 'canvas' ? made.canvas : original.call(document, tag))
    try {
      const result = addPlanKey({ width: 1000, height: 600 }, { pxPerMetre: 40, unit: 'ft', north }, colors)
      return { result, calls: made.calls }
    } finally {
      document.createElement = original
    }
  }

  it('adds a strip under the picture, taller when there is a north arrow to carry', () => {
    const without = draw(null).result
    const withNorth = draw(40).result
    expect(without.width).toBe(1000)
    expect(without.height).toBeGreaterThan(600)
    expect(withNorth.height).toBeGreaterThan(without.height)
  })

  it('writes the scale bar label, and an N only when north is set', () => {
    const letters = (north) => draw(north).calls.filter(([name]) => name === 'fillText').map(([, text]) => text)
    expect(letters(null)).toEqual(['20 ft'])
    expect(letters(40)).toEqual(['20 ft', 'N'])
  })
})

describe('what a saved design keeps', () => {
  const rooms = [{ id: 1, name: 'Hall', x: 0, y: 0, width: 4, height: 4 }]

  it('is the plain list of rooms, exactly as before, while north is not set', () => {
    expect(toStoredPlan(rooms, null)).toBe(rooms)
    expect(toStoredPlan(rooms, undefined)).toBe(rooms)
  })

  it('is the rooms and north together once it is set, even when north is straight up', () => {
    expect(toStoredPlan(rooms, 40)).toEqual({ rooms, north: 40 })
    expect(toStoredPlan(rooms, 0)).toEqual({ rooms, north: 0 })
  })

  it('reads both shapes back, cleaning the rooms either way', () => {
    expect(fromStoredPlan(rooms)).toMatchObject({ north: null, rooms: [{ name: 'Hall' }] })
    expect(fromStoredPlan(toStoredPlan(rooms, 40))).toMatchObject({ north: 40, rooms: [{ name: 'Hall' }] })
    expect(fromStoredPlan({ rooms, north: 'sideways' }).north).toBeNull()
    expect(fromStoredPlan({ rooms, north: 405 }).north).toBe(45)
  })

  it('refuses what holds no usable rooms', () => {
    ;[null, undefined, 'x', 5, {}, { rooms: 'x', north: 10 }].forEach((value) => expect(fromStoredPlan(value)).toBeNull())
  })
})
