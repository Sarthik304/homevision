import { describe, expect, it } from 'vitest'
import { DOOR_FLUSH, leafAngle, leafSink, swingToward } from './doorSwing'

describe('swinging', () => {
  it('eases toward where it is going, and gets there', () => {
    let open = 0
    const seen = []
    for (let frame = 0; frame < 60; frame++) {
      open = swingToward(open, 1, 1 / 60)
      seen.push(open)
    }
    expect(seen[0]).toBeGreaterThan(0)
    expect(seen[0]).toBeLessThan(0.2)
    seen.forEach((v, i) => i > 0 && expect(v).toBeGreaterThanOrEqual(seen[i - 1])) // never goes back on itself
    expect(seen.at(-1)).toBe(1) // lands exactly, rather than creeping for ever
  })

  it('is mostly open within about a third of a second', () => {
    let open = 0
    for (let frame = 0; frame < 20; frame++) open = swingToward(open, 1, 1 / 60)
    expect(open).toBeGreaterThan(0.85)
  })

  it('closes the same way', () => {
    let open = 1
    for (let frame = 0; frame < 90; frame++) open = swingToward(open, 0, 1 / 60)
    expect(open).toBe(0)
  })

  it('swings the same distance however the frames are cut up', () => {
    let slow = 0
    for (let i = 0; i < 5; i++) slow = swingToward(slow, 1, 1 / 30)
    let fast = 0
    for (let i = 0; i < 10; i++) fast = swingToward(fast, 1, 1 / 60)
    expect(slow).toBeCloseTo(fast, 6)
  })
})

describe('the leaf', () => {
  it('lies along the wall when shut and stands square to it when open, turning into the room', () => {
    expect(leafAngle(0, 1)).toBeCloseTo(0, 12)
    expect(leafAngle(1, 1)).toBeCloseTo(-Math.PI / 2, 12)
    expect(leafAngle(1, -1)).toBeCloseTo(Math.PI / 2, 12) // the other way when the room is on the other side of the wall
    expect(leafAngle(0.5, 1)).toBeCloseTo(-Math.PI / 4, 12)
  })

  it('sits flush with the wall face when shut, and moves out to the hinge line as it opens', () => {
    expect(leafSink(1, 1)).toBeCloseTo(0, 12)
    expect(leafSink(0, 1)).toBeCloseTo(-DOOR_FLUSH, 12)
    expect(leafSink(0, -1)).toBeCloseTo(DOOR_FLUSH, 12)
  })
})
