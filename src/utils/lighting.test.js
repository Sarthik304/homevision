import { describe, expect, it } from 'vitest'
import { DEFAULT_LIGHT_TONE, LIGHT_TONES, isLightTone, lightingFor } from './lighting'

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
// how much redder than bluer a colour is: above 1 reads warm, below 1 reads cold
const warmth = (hex) => {
  const [r, , b] = channels(hex)
  return r / b
}

describe('light tones', () => {
  it('offers neutral, warm and cold, with neutral the default', () => {
    expect(LIGHT_TONES.map((tone) => tone.key)).toEqual(['neutral', 'warm', 'cold'])
    expect(DEFAULT_LIGHT_TONE).toBe('neutral')
    expect(isLightTone('warm')).toBe(true)
    expect(isLightTone('green')).toBe(false)
    expect(isLightTone(undefined)).toBe(false)
  })

  it('keeps the original look for neutral, in daylight and in dark mode', () => {
    expect(lightingFor('neutral', false)).toMatchObject({ sky: '#cfe3f7', ground: '#a89478', ambient: 0.6, key: '#fff3e0', keyPower: 1.2, fill: '#dbe8ff', fillPower: 0.28, environment: 0.35 })
    expect(lightingFor('neutral', true)).toMatchObject({ sky: '#3a4a6b', ground: '#15151a', ambient: 0.35, key: '#aebbff', keyPower: 0.55, fill: '#6d7fff', fillPower: 0.12, environment: 0.2, lamp: '#ffe2b8' })
  })

  it('falls back to neutral for a tone it does not know', () => {
    expect(lightingFor('green', false)).toEqual(lightingFor('neutral', false))
    expect(lightingFor(undefined, true)).toEqual(lightingFor('neutral', true))
  })

  it.each([false, true])('makes warm redder than neutral and neutral redder than cold (dark mode: %s)', (dark) => {
    const [warm, neutral, cold] = ['warm', 'neutral', 'cold'].map((tone) => lightingFor(tone, dark))
    for (const part of ['key', 'fill', 'sky']) {
      expect(warmth(warm[part])).toBeGreaterThan(warmth(neutral[part]))
      expect(warmth(neutral[part])).toBeGreaterThan(warmth(cold[part]))
    }
  })

  it('keeps every scene about as bright as the original, so a colour change is not a brightness change', () => {
    for (const dark of [false, true]) {
      const base = lightingFor('neutral', dark)
      for (const tone of ['warm', 'cold']) {
        const scene = lightingFor(tone, dark)
        expect(scene.keyPower).toBeGreaterThanOrEqual(base.keyPower)
        expect(scene.keyPower).toBeLessThanOrEqual(base.keyPower * 1.2)
        expect(scene.ambient).toBeGreaterThanOrEqual(base.ambient)
        expect(scene.ambient).toBeLessThanOrEqual(base.ambient * 1.2)
      }
    }
  })

  it('has a walking lamp for the night scenes only, warm for warm and cool for cold', () => {
    expect(lightingFor('neutral', false).lamp).toBeUndefined()
    expect(lightingFor('warm', false).lamp).toBeUndefined()
    expect(lightingFor('cold', false).lamp).toBeUndefined()
    expect(warmth(lightingFor('warm', true).lamp)).toBeGreaterThan(1.3)
    expect(warmth(lightingFor('cold', true).lamp)).toBeLessThan(1)
  })
})
