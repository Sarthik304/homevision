import { describe, expect, it } from 'vitest'
import { neighbourRoom, readingOrder } from './roomOrder'

const rooms = [
  { id: 'c', x: 0, y: 6 },
  { id: 'b', x: 8, y: 0.3 },
  { id: 'a', x: 0, y: 0 },
  { id: 'd', x: 7, y: 6.4 },
]

describe('the order Tab goes through the rooms', () => {
  it('reads top row first and left to right, a room a little out of line staying in its row', () => {
    expect(readingOrder(rooms).map((r) => r.id)).toEqual(['a', 'b', 'c', 'd'])
  })

  it('goes to the next room, and back to the one before', () => {
    expect(neighbourRoom(rooms, 'a')?.id).toBe('b')
    expect(neighbourRoom(rooms, 'c')?.id).toBe('d')
    expect(neighbourRoom(rooms, 'c', true)?.id).toBe('b')
  })

  it('starts at the first room (the last, going back) when none is selected', () => {
    expect(neighbourRoom(rooms, null)?.id).toBe('a')
    expect(neighbourRoom(rooms, null, true)?.id).toBe('d')
  })

  it('gives nothing past the last room or back from the first, so Tab can carry on out of the plan', () => {
    expect(neighbourRoom(rooms, 'd')).toBeNull()
    expect(neighbourRoom(rooms, 'a', true)).toBeNull()
  })

  it('gives nothing when there are no rooms', () => {
    expect(neighbourRoom([], null)).toBeNull()
  })
})
