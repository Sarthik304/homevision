import { describe, expect, it } from 'vitest'
import { doorOwnerId, ownedDoors, ownedWindows } from './doorLeaf'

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

  it('hands a shared doorway that opens the other way to the other room, as an ordinary swing into it', () => {
    const flippedA = { id: 1, doors: [{ id: 'shared', wall: 'right', flip: true }] }
    const flippedB = { id: 2, doors: [{ id: 'shared', wall: 'left', flip: true }] }
    expect(ownedDoors(flippedA, [flippedA, flippedB])).toEqual([])
    expect(ownedDoors(flippedB, [flippedA, flippedB])).toEqual([{ id: 'shared', wall: 'left', flip: false }])
  })

  it('lets the first room that lists the doorway decide whether it is flipped, if the two halves disagree', () => {
    const first = { id: 1, doors: [{ id: 'shared', wall: 'right' }] }
    const second = { id: 2, doors: [{ id: 'shared', wall: 'left', flip: true }] }
    expect(ownedDoors(first, [first, second])).toHaveLength(1)
    expect(ownedDoors(second, [first, second])).toEqual([])
  })

  it('keeps the flip of a door nobody shares, which swings out of its room', () => {
    const solo = { id: 1, doors: [{ id: 'out', wall: 'top', flip: true }] }
    expect(ownedDoors(solo, [solo, b])).toEqual([{ id: 'out', wall: 'top', flip: true }])
  })

  it('treats every door as owned when the room is not in the list', () => {
    expect(ownedDoors(a, []).map((d) => d.id)).toEqual(['shared', 'a-only'])
  })

  it('copes with a room that has no doors', () => {
    expect(ownedDoors({ id: 3 }, [a, b])).toEqual([])
  })
})

describe('window ownership', () => {
  const room = (id, windows) => ({ id, windows })

  it('gives a window two rooms share to the first room that lists it', () => {
    const rooms = [room(1, [{ id: 'w', wall: 'right' }]), room(2, [{ id: 'w', wall: 'left' }])]
    expect(ownedWindows(rooms[0], rooms)).toHaveLength(1)
    expect(ownedWindows(rooms[1], rooms)).toHaveLength(0)
  })

  it('leaves each room its own windows', () => {
    const rooms = [room(1, [{ id: 'a' }]), room(2, [{ id: 'b' }, { id: 'c' }])]
    expect(ownedWindows(rooms[0], rooms).map((w) => w.id)).toEqual(['a'])
    expect(ownedWindows(rooms[1], rooms).map((w) => w.id)).toEqual(['b', 'c'])
  })

  it('copes with a room that has no windows, or is not one of the rooms', () => {
    expect(ownedWindows({ id: 1 }, [{ id: 1 }])).toEqual([])
    const stranger = room(9, [{ id: 'x' }])
    expect(ownedWindows(stranger, [room(1, [])])).toHaveLength(1)
  })
})

