import { describe, expect, it } from 'vitest'
import { TIDY_TOLERANCE, tidyRooms } from './tidyRooms'
import { INITIAL_ROOMS } from '../constants/initialLayout'

const room = (id, x, y, width, height, extra = {}) => ({ id, name: `R${id}`, x, y, width, height, shape: 'rect', rotation: 0, ...extra })
const byId = (rooms, id) => rooms.find((r) => r.id === id)

describe('tidyRooms', () => {
  it('closes a small gap between side-by-side rooms by moving the later one', () => {
    const { rooms, movedIds } = tidyRooms([room(1, 0, 0, 5, 4), room(2, 5.06, 0, 4, 4)])
    expect(byId(rooms, 2).x).toBeCloseTo(5, 6)
    expect(byId(rooms, 1).x).toBe(0)
    expect(movedIds).toEqual([2])
  })

  it('leaves a locked room where it is, though it still counts as a neighbour for the others', () => {
    const locked = tidyRooms([room(1, 0, 0, 5, 4), room(2, 5.06, 0, 4, 4, { locked: true })])
    expect(byId(locked.rooms, 2).x).toBe(5.06)
    expect(locked.movedIds).toEqual([])
    const beside = tidyRooms([room(1, 0, 0, 5, 4, { locked: true }), room(2, 5.06, 0, 4, 4)])
    expect(byId(beside.rooms, 2).x).toBeCloseTo(5, 6)
  })

  it('pulls a room back out of a small overlap', () => {
    const { rooms } = tidyRooms([room(1, 0, 0, 5, 4), room(2, 4.95, 0, 4, 4)])
    expect(byId(rooms, 2).x).toBeCloseTo(5, 6)
  })

  it('works vertically too', () => {
    const { rooms } = tidyRooms([room(1, 0, 0, 5, 4), room(2, 0, 4.1, 5, 3)])
    expect(byId(rooms, 2).y).toBeCloseTo(4, 6)
  })

  it('lines up two edges that are almost in line', () => {
    // room 2 hangs 4 cm lower than room 1 although they are neighbours
    const { rooms } = tidyRooms([room(1, 0, 0, 5, 4), room(2, 5, 0.04, 4, 4)])
    expect(byId(rooms, 2).y).toBeCloseTo(0, 6)
  })

  it('leaves a deliberate gap alone', () => {
    const layout = [room(1, 0, 0, 5, 4), room(2, 5 + TIDY_TOLERANCE + 0.2, 0, 4, 4)]
    const { rooms, movedIds } = tidyRooms(layout)
    expect(rooms).toEqual(layout)
    expect(movedIds).toEqual([])
  })

  it('never changes a room\'s size', () => {
    const { rooms } = tidyRooms([room(1, 0, 0, 5, 4), room(2, 5.06, 0.03, 4, 3.5)])
    expect(byId(rooms, 2)).toMatchObject({ width: expect.closeTo(4, 6), height: expect.closeTo(3.5, 6) })
  })

  it('leaves a tidy plan exactly as it is, returning the very same rooms', () => {
    const layout = [room(1, 0, 0, 5, 4), room(2, 5, 0, 4, 4), room(3, 0, 4, 9, 3)]
    const { rooms, movedIds } = tidyRooms(layout)
    expect(movedIds).toEqual([])
    rooms.forEach((r, i) => expect(r).toBe(layout[i]))
  })

  it('leaves the sample plan alone', () => {
    const { movedIds } = tidyRooms(INITIAL_ROOMS)
    expect(movedIds).toEqual([])
  })

  it('does nothing further when run again', () => {
    const once = tidyRooms([room(1, 0, 0, 5, 4), room(2, 5.06, 0.03, 4, 4), room(3, 0.02, 4.08, 9, 3)]).rooms
    const twice = tidyRooms(once)
    expect(twice.movedIds).toEqual([])
  })

  it('does not move rotated or four-sided rooms, and they are not snapped to', () => {
    const turned = room(2, 5.06, 0, 4, 4, { rotation: 30 })
    const quad = room(3, 10.05, 0, 4, 4, { shape: 'quad' })
    const { rooms } = tidyRooms([room(1, 0, 0, 5, 4), turned, quad])
    expect(byId(rooms, 2)).toBe(turned)
    expect(byId(rooms, 3)).toBe(quad)
  })

  it('snaps to an L-shaped room but never moves it', () => {
    const l = room(1, 0, 0, 6, 5, { shape: 'L', notchWidth: 2, notchHeight: 2 })
    const { rooms } = tidyRooms([l, room(2, 0.05, 5.07, 6, 3)])
    expect(byId(rooms, 1)).toBe(l)
    expect(byId(rooms, 2).y).toBeCloseTo(5, 6)
  })

  it('cleans float noise so two rooms agree exactly where their shared edge is', () => {
    const a = room(1, 0.1 + 0.2, 0, 4.7 + 0.1, 4) // 0.30000000000000004 and 4.800000000000001
    const b = room(2, 0.1 + 0.2 + 4.7 + 0.1, 0, 3, 4)
    const { rooms } = tidyRooms([a, b])
    expect(byId(rooms, 1).x + byId(rooms, 1).width).toBe(byId(rooms, 2).x)
  })
})

describe('tidyRooms: floors', () => {
  it('lines a room up with neighbours on its own floor, not with a room on another floor', () => {
    const { rooms } = tidyRooms([room(1, 0, 0, 5, 4, { level: 1 }), room(2, 5.06, 0, 4, 4)])
    expect(byId(rooms, 2).x).toBe(5.06) // the only other room is upstairs, so nothing to snap to
  })
})
