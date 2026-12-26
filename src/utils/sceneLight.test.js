import { describe, expect, it } from 'vitest'
import { DEFAULT_FILL_POSITION, DEFAULT_SUN_POSITION, SUN_DISTANCE, lampColor, mixHex, sceneLight } from './sceneLight'
import { lightingFor } from './lighting'
import { NOON } from './sunModel'

const channel = (hexColour, i) => parseInt(hexColour.slice(1 + i * 2, 3 + i * 2), 16)
const length = ([x, y, z]) => Math.hypot(x, y, z)

describe('mixing colours', () => {
  it('goes from the first to the second', () => {
    expect(mixHex('#000000', '#ffffff', 0)).toBe('#000000')
    expect(mixHex('#000000', '#ffffff', 1)).toBe('#ffffff')
    expect(mixHex('#ff0000', '#0000ff', 0.5)).toBe('#800080')
  })
})

describe('with no time chosen and no night', () => {
  it('is exactly the light the 3D view has always had, for every colour of light and for dark mode', () => {
    for (const tone of ['neutral', 'warm', 'cold']) {
      for (const darkMode of [false, true]) {
        const look = sceneLight({ tone, darkMode, workspace: '#F7F7F7' })
        expect(look).toMatchObject(lightingFor(tone, darkMode))
        expect(look.sunPosition).toEqual(DEFAULT_SUN_POSITION)
        expect(look.fillPosition).toEqual(DEFAULT_FILL_POSITION)
        expect(look.background).toBe('#F7F7F7')
        expect(look.sunOn).toBe(false)
        expect(look.night).toBe(false)
        expect(look.gridDark).toBe(false)
      }
    }
  })

  it('does not move when north is set: the sun is not in play', () => {
    expect(sceneLight({ tone: 'neutral', north: 40 }).sunPosition).toEqual(DEFAULT_SUN_POSITION)
  })
})

describe('with the sun at a time of day', () => {
  const at = (minutes, extra = {}) => sceneLight({ tone: 'neutral', minutes, ...extra })

  it('puts the light where the sun is, at a set distance, and follows north', () => {
    const noon = at(NOON, { north: 0 })
    expect(length(noon.sunPosition)).toBeCloseTo(SUN_DISTANCE, 6)
    expect(noon.sunOn).toBe(true)
    expect(noon.sunPosition[2]).toBeGreaterThan(0) // (the south, which is the bottom of the plan, with north at the top)
    expect(at(NOON, { north: 180 }).sunPosition[2]).toBeLessThan(0)
    expect(at(NOON, { north: null }).sunPosition).toEqual(at(NOON, { north: 0 }).sunPosition)
  })

  it('keeps the fill light opposite the sun', () => {
    const look = at(8 * 60, { north: 0 })
    expect(Math.sign(look.fillPosition[0])).toBe(-Math.sign(look.sunPosition[0]))
    expect(Math.sign(look.fillPosition[2])).toBe(-Math.sign(look.sunPosition[2]))
  })

  it('is at full strength at noon, weaker and more orange towards the evening, and the sky follows', () => {
    const noon = at(NOON)
    const evening = at(17 * 60)
    const base = lightingFor('neutral', false)
    expect(noon.keyPower).toBeCloseTo(base.keyPower, 6)
    expect(noon.key).toBe(base.key)
    expect(noon.sky).toBe(base.sky)
    expect(evening.keyPower).toBeLessThan(noon.keyPower)
    expect(evening.ambient).toBeLessThan(noon.ambient)
    expect(channel(evening.key, 0) - channel(evening.key, 2)).toBeGreaterThan(channel(noon.key, 0) - channel(noon.key, 2)) // (redder)
    expect(evening.sky).not.toBe(noon.sky)
    expect(evening.background).not.toBe(noon.background)
  })

  it('still shows the colour chosen in the Lighting menu', () => {
    expect(at(NOON, { tone: 'warm' }).key).toBe(lightingFor('warm', false).key)
    expect(at(NOON, { tone: 'cold' }).sky).toBe(lightingFor('cold', false).sky)
    expect(at(17 * 60, { tone: 'cold' }).key).not.toBe(at(17 * 60, { tone: 'neutral' }).key)
  })

  it('keeps dark mode dim, and only moves the light and its shadows', () => {
    const dark = at(NOON, { darkMode: true })
    const base = lightingFor('neutral', true)
    expect(dark).toMatchObject({ keyPower: base.keyPower, ambient: base.ambient, key: base.key, sky: base.sky })
    expect(dark.sunPosition).not.toEqual(DEFAULT_SUN_POSITION)
  })

  it('tints the backdrop by the sky, but not in dark mode', () => {
    expect(at(17 * 60, { workspace: '#F7F7F7' }).background).not.toBe('#F7F7F7')
    expect(at(17 * 60, { darkMode: true, workspace: '#121214' }).background).toBe('#121214')
  })
})

describe('the Night view', () => {
  const night = sceneLight({ tone: 'neutral', night: true, minutes: NOON })
  const day = sceneLight({ tone: 'neutral', minutes: NOON })

  it('dims the sun, the sky and the reflected light, so a lit room shows against the dark', () => {
    expect(night.keyPower).toBeLessThan(day.keyPower * 0.2)
    expect(night.ambient).toBeLessThan(day.ambient * 0.5)
    expect(night.environment).toBeLessThan(day.environment * 0.5)
    expect(night.night).toBe(true)
    expect(night.sunOn).toBe(false) // (the sun is not in the sky: only faint moonlight, from the usual direction)
    expect(night.sunPosition).toEqual(DEFAULT_SUN_POSITION)
  })

  it('has a dark backdrop and asks for the grid in the dark colours', () => {
    expect(channel(night.background, 0) + channel(night.background, 1) + channel(night.background, 2)).toBeLessThan(120)
    expect(night.gridDark).toBe(true)
  })

  it('takes the colour of a room light from the Lighting menu', () => {
    for (const tone of ['neutral', 'warm', 'cold']) {
      expect(lampColor(tone)).toBe(lightingFor(tone, true).lamp)
      expect(sceneLight({ tone, night: true }).lamp).toBe(lampColor(tone))
    }
    expect(lampColor('warm')).not.toBe(lampColor('cold'))
  })
})
