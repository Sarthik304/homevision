import { describe, expect, it } from 'vitest'
import { floorPointFromRay, isDoubleTap, isTap, steerToward } from './walkSteering'

describe('isTap', () => {
  it('is a quick press that barely moved', () => expect(isTap({ distance: 3, ms: 120 })).toBe(true))
  it('is not a drag', () => expect(isTap({ distance: 40, ms: 120 })).toBe(false))
  it('is not a long press', () => expect(isTap({ distance: 2, ms: 900 })).toBe(false))
})

describe('floorPointFromRay', () => {
  const eye = { x: 1, y: 1.6, z: 2 }

  it('finds where a downward ray meets the floor', () => {
    // straight ahead (-z) and down at 45 degrees from 1.6 m up lands 1.6 m in front
    const point = floorPointFromRay(eye, { x: 0, y: -Math.SQRT1_2, z: -Math.SQRT1_2 })
    expect(point.x).toBeCloseTo(1, 6)
    expect(point.z).toBeCloseTo(0.4, 6)
  })

  it('ignores the sky and the horizon', () => {
    expect(floorPointFromRay(eye, { x: 0, y: 0.3, z: -1 })).toBeNull()
    expect(floorPointFromRay(eye, { x: 0, y: 0, z: -1 })).toBeNull()
  })

  it('ignores a spot too far away to walk to', () => {
    expect(floorPointFromRay(eye, { x: 0, y: -0.01, z: -1 })).toBeNull() // lands ~160 m off
  })
})

describe('steerToward', () => {
  const here = { x: 0, z: 0 }

  it('walks straight on when already facing the target', () => {
    // yaw 0 faces -z, so a target straight ahead is at negative z
    const step = steerToward(here, 0, { x: 0, z: -5 }, 1)
    expect(step.yaw).toBeCloseTo(0, 6)
    expect(step.forward).toBeCloseTo(1, 6)
    expect(step.distance).toBeCloseTo(5, 6)
  })

  it('turns toward a target off to the side, by no more than the turn allowed', () => {
    const toTheRight = { x: 5, z: 0 } // facing -z, so +x is on the right
    const step = steerToward(here, 0, toTheRight, 0.2)
    expect(step.yaw).toBeCloseTo(-0.2, 6) // turning right means yaw goes down (the view turns clockwise)
    expect(step.forward).toBeLessThan(1)
  })

  it('does not step forward while facing away', () => {
    const behind = { x: 0, z: 5 }
    expect(steerToward(here, 0, behind, 0.1).forward).toBe(0)
  })

  it('takes the short way round', () => {
    const step = steerToward(here, 3, { x: 0, z: 5 }, 0.5) // facing nearly backwards already; target is behind-ish
    expect(Math.abs(step.yaw - 3)).toBeLessThanOrEqual(0.5 + 1e-9)
  })

  it('arrives facing the target once the turn is done', () => {
    let yaw = 0
    for (let i = 0; i < 40; i++) yaw = steerToward(here, yaw, { x: 5, z: 0 }, 0.1).yaw
    expect(steerToward(here, yaw, { x: 5, z: 0 }, 0.1).forward).toBeCloseTo(1, 6)
  })

  it('stands still at the target', () => {
    expect(steerToward(here, 1, { x: 0, z: 0 }, 1)).toEqual({ yaw: 1, forward: 0, distance: 0 })
  })
})

describe('isDoubleTap', () => {
  const first = { time: 1000, x: 200, y: 300 }
  it('is a second tap soon after the first and close to it', () => expect(isDoubleTap(first, { time: 1250, x: 210, y: 305 })).toBe(true))
  it('is not when it comes too late', () => expect(isDoubleTap(first, { time: 1600, x: 200, y: 300 })).toBe(false))
  it('is not when it lands somewhere else', () => expect(isDoubleTap(first, { time: 1200, x: 300, y: 300 })).toBe(false))
  it('is not when there was no first tap', () => expect(isDoubleTap(null, { time: 1200, x: 200, y: 300 })).toBe(false))
})
