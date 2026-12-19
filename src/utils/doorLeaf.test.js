import { describe, expect, it } from 'vitest'
import { doorOwnerId, ownedDoors } from './doorLeaf'

const a = { id: 1, doors: [{ id: 'shared', wall: 'right' }, { id: 'a-only', wall: 'top' }] }
const b = { id: 2, doors: [{ id: 'shared', wall: 'left' }, { id: 'b-only', wall: 'bottom' }] }

describe('door ownership', () => {
  it('belongs to the first room that lists it', () => {
    expect(doorOwnerId([a, b], 'shared')).toBe(1)
    expect(doorOwnerId([b, a], 'shared')).toBe(2)
    expect(doorOwnerId([a, b], 'b-only')).toBe(2)
    expect(doorOwnerId([a, b], 'nobody')).toBeUndefined()
  })

  it('gives a shared doorway to exactly one of its two rooms', () => {
    expect(ownedDoors(a, [a, b]).map((d) => d.id)).toEqual(['shared', 'a-only'])
    expect(ownedDoors(b, [a, b]).map((d) => d.id)).toEqual(['b-only'])
  })

  it('treats every door as owned when the room is not in the list', () => {
    expect(ownedDoors(a, []).map((d) => d.id)).toEqual(['shared', 'a-only'])
  })

  it('copes with a room that has no doors', () => {
    expect(ownedDoors({ id: 3 }, [a, b])).toEqual([])
  })
})
