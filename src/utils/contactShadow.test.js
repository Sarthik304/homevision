import { describe, expect, it } from 'vitest'
import { CONTACT_SHADOW_STRENGTH, contactShadowStops } from './contactShadow'

describe('contactShadowStops', () => {
  it('is darkest at the wall and gone at the far edge', () => {
    const stops = contactShadowStops()
    expect(stops[0]).toEqual([0, CONTACT_SHADOW_STRENGTH])
    expect(stops[stops.length - 1]).toEqual([1, 0])
  })

  it('fades steadily, quickly at first and then more gently', () => {
    const opacities = contactShadowStops().map(([, opacity]) => opacity)
    opacities.forEach((o, i) => i > 0 && expect(o).toBeLessThan(opacities[i - 1]))
    const drops = opacities.slice(1).map((o, i) => opacities[i] - o)
    drops.forEach((d, i) => i > 0 && expect(d).toBeLessThan(drops[i - 1]))
  })

  it('never goes past the strength it is given', () => {
    contactShadowStops(0.5).forEach(([, opacity]) => expect(opacity).toBeLessThanOrEqual(0.5))
  })
})
