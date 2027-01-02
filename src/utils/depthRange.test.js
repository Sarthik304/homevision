import { describe, expect, it } from 'vitest'
import { NEAR_MAX, NEAR_MIN, nearPlaneFor } from './depthRange'

const house = { width: 12, depth: 8, height: 3 }

describe('nearPlaneFor', () => {
  it('is the usual 10 cm with the camera inside the house or close to it', () => {
    expect(nearPlaneFor([0, 1.6, 0], house)).toBe(NEAR_MIN)
    expect(nearPlaneFor([6.5, 2, 0], house)).toBe(NEAR_MIN)
  })

  it('moves out as the camera goes further from the house, a fifth of the way at most', () => {
    const near = nearPlaneFor([6 + 1 + 10, 1, 0], house) // ten metres clear of the house
    expect(near).toBeCloseTo(2 * 0.75, 6) // capped below: 10 m * 0.2 = 2 m would be past NEAR_MAX
    expect(nearPlaneFor([6 + 1 + 4, 1, 0], house)).toBeCloseTo(0.8, 6)
  })

  it('never passes its ceiling, wherever the camera is', () => {
    expect(nearPlaneFor([300, 300, 300], house)).toBe(NEAR_MAX)
  })

  it('never reaches the house: the plane is always well short of the nearest wall', () => {
    for (const position of [[20, 20, 20], [14, 6, 3], [0, 25, 0], [-9, 1, 12]]) {
      const dx = Math.max(0, Math.abs(position[0]) - 6)
      const dz = Math.max(0, Math.abs(position[2]) - 4)
      const dy = Math.max(0, position[1] - 3)
      expect(nearPlaneFor(position, house)).toBeLessThanOrEqual(Math.max(NEAR_MIN, Math.hypot(dx, dy, dz) * 0.2))
    }
  })

  it('is finer at the default view than the old fixed 10 cm', () => {
    expect(nearPlaneFor([20, 20, 20], house)).toBeGreaterThan(NEAR_MIN * 5)
  })
})
