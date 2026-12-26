import { describe, expect, it } from 'vitest'
import { FIRST_MINUTE, LAST_MINUTE, MINUTE_STEP, NOON, SUN_PRESETS, cleanMinutes, daylightAt, partOfDay, sunAt, sunDirection, sunWords, timeLabel } from './sunModel'

const length = ([x, y, z]) => Math.hypot(x, y, z)

describe('where the sun is', () => {
  it('rises in the east, is due south and highest at noon, and sets in the west', () => {
    expect(sunAt(FIRST_MINUTE).azimuth).toBe(90)
    expect(sunAt(NOON)).toMatchObject({ azimuth: 180, elevation: 70 })
    expect(sunAt(LAST_MINUTE).azimuth).toBe(270)
  })

  it('climbs towards noon and falls after it, the same either side', () => {
    expect(sunAt(9 * 60).elevation).toBeLessThan(sunAt(11 * 60).elevation)
    expect(sunAt(13 * 60).elevation).toBeGreaterThan(sunAt(15 * 60).elevation)
    expect(sunAt(9 * 60).elevation).toBeCloseTo(sunAt(15 * 60).elevation, 6)
  })

  it('is never drawn lower than a few degrees, so shadows do not run off the ground, while the light still fades to nothing', () => {
    expect(sunAt(FIRST_MINUTE).elevation).toBe(8)
    expect(sunAt(FIRST_MINUTE).height).toBe(0)
    expect(daylightAt(FIRST_MINUTE)).toBe(0)
    expect(daylightAt(NOON)).toBe(1)
    expect(daylightAt(17 * 60)).toBeGreaterThan(0)
    expect(daylightAt(17 * 60)).toBeLessThan(0.5)
  })

  it('has the three presets in the order of the day, in the slider\'s range', () => {
    expect(SUN_PRESETS.map((p) => p.label)).toEqual(['Morning', 'Noon', 'Evening'])
    const times = SUN_PRESETS.map((p) => p.minutes)
    expect([...times].sort((a, b) => a - b)).toEqual(times)
    times.forEach((t) => {
      expect(t).toBeGreaterThanOrEqual(FIRST_MINUTE)
      expect(t).toBeLessThanOrEqual(LAST_MINUTE)
      expect(t % MINUTE_STEP).toBe(0)
    })
  })
})

describe('which way the light shines on the plan', () => {
  it('is a unit vector pointing up from the house to the sun', () => {
    for (const t of [FIRST_MINUTE, 9 * 60, NOON, 16 * 60, LAST_MINUTE]) {
      const direction = sunDirection(t, 30)
      expect(length(direction)).toBeCloseTo(1, 6)
      expect(direction[1]).toBeGreaterThan(0)
    }
  })

  it('with north at the top of the plan, puts the noon sun at the bottom (south), the morning sun on the right and the evening sun on the left', () => {
    const [noonX, , noonZ] = sunDirection(NOON, 0)
    expect(noonX).toBeCloseTo(0, 6)
    expect(noonZ).toBeGreaterThan(0.2) // (z runs down the plan)
    expect(sunDirection(8 * 60, 0)[0]).toBeGreaterThan(0)
    expect(sunDirection(17 * 60, 0)[0]).toBeLessThan(0)
  })

  it('turns with north: north pointing right puts the noon sun on the left, north pointing down puts it at the top', () => {
    const right = sunDirection(NOON, 90)
    expect(right[0]).toBeLessThan(-0.2)
    expect(right[2]).toBeCloseTo(0, 6)
    const down = sunDirection(NOON, 180)
    expect(down[2]).toBeLessThan(-0.2)
  })

  it('stands in the top of the plan for north when it is not set, which is the same as north set to 0', () => {
    expect(sunDirection(9 * 60, null)).toEqual(sunDirection(9 * 60, 0))
    expect(sunDirection(9 * 60, undefined)).toEqual(sunDirection(9 * 60, 0))
    expect(sunDirection(9 * 60, NaN)).toEqual(sunDirection(9 * 60, 0))
  })
})

describe('words for the sun', () => {
  it('names the time the way people say it', () => {
    expect(timeLabel(6 * 60)).toBe('6:00 am')
    expect(timeLabel(8 * 60 + 30)).toBe('8:30 am')
    expect(timeLabel(12 * 60)).toBe('12:00 pm')
    expect(timeLabel(17 * 60 + 15)).toBe('5:15 pm')
    expect(timeLabel(0)).toBe('12:00 am')
  })

  it('names the part of the day', () => {
    expect(partOfDay(8 * 60)).toBe('morning')
    expect(partOfDay(NOON)).toBe('around noon')
    expect(partOfDay(15 * 60)).toBe('afternoon')
    expect(partOfDay(17 * 60)).toBe('evening')
  })

  it('says where the sun is only when north is set: otherwise a direction would be made up', () => {
    expect(sunWords(NOON, null)).toBeNull()
    expect(sunWords(NOON, undefined)).toBeNull()
    expect(sunWords(NOON, 0)).toBe('The sun is in the south, 70° up.')
    expect(sunWords(8 * 60, 120)).toMatch(/^The sun is in the south-east, 35° up\.$/)
    expect(sunWords(17 * 60, 45)).toMatch(/west/)
  })
})

describe('a time kept earlier', () => {
  it('is read back in whole steps inside the slider, or as "none"', () => {
    expect(cleanMinutes(NOON)).toBe(NOON)
    expect(cleanMinutes(8 * 60 + 7)).toBe(8 * 60)
    expect(cleanMinutes(3 * 60)).toBe(FIRST_MINUTE)
    expect(cleanMinutes(23 * 60)).toBe(LAST_MINUTE)
    expect(cleanMinutes(null)).toBeNull()
    expect(cleanMinutes('noon')).toBeNull()
    expect(cleanMinutes(NaN)).toBeNull()
    expect(cleanMinutes(Infinity)).toBeNull()
  })
})
