import { describe, expect, it } from 'vitest'
import { joystickInput } from './joystick'

const TRAVEL = 40

describe('joystickInput', () => {
  it('does nothing when untouched or resting in the middle', () => {
    expect(joystickInput(0, 0, TRAVEL)).toEqual({ forward: 0, strafe: 0, knobX: 0, knobY: 0 })
    const rest = joystickInput(3, -2, TRAVEL)
    expect(rest.forward).toBe(0)
    expect(rest.strafe).toBe(0)
  })

  it('walks forward when pushed up, backward when pushed down', () => {
    expect(joystickInput(0, -TRAVEL, TRAVEL).forward).toBeCloseTo(1)
    expect(joystickInput(0, TRAVEL, TRAVEL).forward).toBeCloseTo(-1)
  })

  it('steps right when pushed right, left when pushed left', () => {
    expect(joystickInput(TRAVEL, 0, TRAVEL).strafe).toBeCloseTo(1)
    expect(joystickInput(-TRAVEL, 0, TRAVEL).strafe).toBeCloseTo(-1)
  })

  it('goes slower the less it is pushed', () => {
    const half = joystickInput(0, -TRAVEL / 2, TRAVEL).forward
    expect(half).toBeGreaterThan(0)
    expect(half).toBeLessThan(1)
    expect(joystickInput(0, -TRAVEL * 0.75, TRAVEL).forward).toBeGreaterThan(half)
  })

  it('reaches top speed a little before the very edge', () => {
    expect(joystickInput(0, -TRAVEL * 0.9, TRAVEL).forward).toBeCloseTo(1)
  })

  it('moves diagonally by pushing diagonally, never faster than straight ahead', () => {
    const { forward, strafe } = joystickInput(TRAVEL, -TRAVEL, TRAVEL)
    expect(forward).toBeGreaterThan(0)
    expect(strafe).toBeGreaterThan(0)
    expect(Math.hypot(forward, strafe)).toBeLessThanOrEqual(1.0000001)
  })

  it('keeps the knob inside the stick however far the thumb strays', () => {
    const { knobX, knobY, forward } = joystickInput(300, 0, TRAVEL)
    expect(knobX).toBeCloseTo(TRAVEL)
    expect(knobY).toBeCloseTo(0)
    expect(forward).toBeCloseTo(0)
  })

  it('draws the knob where the thumb is while inside the dead zone', () => {
    const { knobX, knobY } = joystickInput(2, 3, TRAVEL)
    expect(knobX).toBeCloseTo(2)
    expect(knobY).toBeCloseTo(3)
  })
})
