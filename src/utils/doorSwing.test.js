import { describe, expect, it } from 'vitest'
import { DOOR_CLOSE_GAP, DOOR_FLUSH, doorReach, doorWantsOpen, leafAngle, leafSink, swingToward } from './doorSwing'

describe('when a door opens', () => {
  it('opens for someone who comes within reach of the doorway, and not before', () => {
    const width = 0.9
    expect(doorWantsOpen(false, doorReach(width) - 0.05, width)).toBe(true)
    expect(doorWantsOpen(false, doorReach(width) + 0.05, width)).toBe(false)
  })

  it('reaches further for a wider doorway, so the whole swing of the leaf is covered', () => {
    expect(doorReach(2)).toBeGreaterThan(doorReach(0.9))
    ;[0.6, 0.9, 1.5, 3].forEach((width) => expect(doorReach(width)).toBeGreaterThan(Math.hypot(width / 2, width))) // farther than the leaf's tip is from the middle
  })

  it('stays open a little farther out than it opened, so it does not flutter at the edge', () => {
    const width = 0.9
    const between = doorReach(width) + DOOR_CLOSE_GAP / 2
    expect(doorWantsOpen(false, between, width)).toBe(false) // a shut door does not open here...
    expect(doorWantsOpen(true, between, width)).toBe(true) // ...but an open one does not shut yet
    expect(doorWantsOpen(true, doorReach(width) + DOOR_CLOSE_GAP + 0.01, width)).toBe(false)
  })
})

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
