import { describe, expect, it } from 'vitest'
import { LEVEL_SWITCH, groundHeightAt, levelAtHeight } from './walkLevels'
import { STOREY_HEIGHT } from '../constants/levels'
import { allStairs } from './stairs'

describe('levelAtHeight', () => {
  it('is the floor you stand on, switching to the next just before the top of a flight', () => {
    expect(levelAtHeight(0, 2)).toBe(0)
    expect(levelAtHeight(STOREY_HEIGHT / 2, 2)).toBe(0)
    expect(levelAtHeight(STOREY_HEIGHT - LEVEL_SWITCH - 0.01, 2)).toBe(0)
    expect(levelAtHeight(STOREY_HEIGHT - LEVEL_SWITCH + 0.01, 2)).toBe(1)
    expect(levelAtHeight(STOREY_HEIGHT, 2)).toBe(1)
  })

  it('never names a floor that does not exist', () => {
    expect(levelAtHeight(99, 2)).toBe(1)
    expect(levelAtHeight(-5, 2)).toBe(0)
    expect(levelAtHeight(STOREY_HEIGHT, 1)).toBe(0)
  })
})

describe('groundHeightAt', () => {
  // a stair on the ground floor, x 3-4, y 2-6, rising north (toward y = 2)
  const room = { id: 1, x: 2, y: 1, width: 6, height: 8, stairs: [{ id: 's', x: 1, y: 1, width: 1, length: 4, direction: 'n' }] }
  const stairs = allStairs([room])

  it('is the floor when you are not on a flight', () => {
    expect(groundHeightAt(stairs, 6, 6, 0, 2)).toBe(0)
    expect(groundHeightAt(stairs, 6, 6, STOREY_HEIGHT, 2)).toBeCloseTo(STOREY_HEIGHT, 9)
  })

  it('rises along a flight from the foot to the head', () => {
    expect(groundHeightAt(stairs, 3.5, 6, 0, 2)).toBeCloseTo(0, 9)
    expect(groundHeightAt(stairs, 3.5, 4, 0.5, 2)).toBeCloseTo(STOREY_HEIGHT / 2, 9)
    expect(groundHeightAt(stairs, 3.5, 2, 3, 2)).toBeCloseTo(STOREY_HEIGHT, 9)
  })

  it('has no floor to stand on over the opening, only the flight', () => {
    // up on the upper floor at the top of the flight, you are at the flight's head height, which is the floor
    expect(groundHeightAt(stairs, 3.5, 2.2, STOREY_HEIGHT, 2)).toBeCloseTo(groundHeightAt(stairs, 3.5, 2.2, 3, 2), 9)
  })

  it('follows the flight nearest your feet when two flights are stacked', () => {
    const second = { id: 2, level: 1, x: 2, y: 1, width: 6, height: 8, stairs: [{ id: 't', x: 1, y: 1, width: 1, length: 4, direction: 'n' }] }
    const both = allStairs([room, second])
    expect(groundHeightAt(both, 3.5, 4, 0.5, 3)).toBeCloseTo(STOREY_HEIGHT / 2, 9) // on the lower flight
    expect(groundHeightAt(both, 3.5, 4, STOREY_HEIGHT + 0.5, 3)).toBeCloseTo(STOREY_HEIGHT * 1.5, 9) // on the upper one
  })
})
