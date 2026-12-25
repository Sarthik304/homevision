import { describe, expect, it } from 'vitest'
import { findFreeSpot, newRoomSize } from './roomPlacement'

const room = (x, y, width, height, extra) => ({ x, y, width, height, ...extra })
const box = (spot, size) => ({ ...spot, width: size, height: size })
const overlap = (a, b) => a.x < b.x + b.width - 1e-6 && a.x + a.width > b.x + 1e-6 && a.y < b.y + b.height - 1e-6 && a.y + a.height > b.y + 1e-6

describe('newRoomSize', () => {
  it('is 4 m in metres and a round 12 ft in every other unit', () => {
    expect(newRoomSize('m')).toBe(4)
    ;['ft', 'yd', 'in'].forEach((unit) => expect(newRoomSize(unit)).toBeCloseTo(3.6576, 6))
  })
})

describe('findFreeSpot', () => {
  it('centres the room on the view when that is free', () => {
    const spot = findFreeSpot([room(0, 0, 4, 4)], 4, 4, { x: 20, y: 20 })
    expect(spot).toEqual({ x: 18, y: 18 })
  })

  it('works on an empty floor', () => {
    expect(findFreeSpot([], 4, 4, { x: 5, y: 5 })).toEqual({ x: 3, y: 3 })
  })

  it('lets a new room touch a neighbour without counting that as overlap', () => {
    // the room could be centred at (8, 2) and sit flush against the one at x 0-4
    expect(findFreeSpot([room(0, 0, 4, 4)], 4, 4, { x: 6, y: 2 })).toEqual({ x: 4, y: 0 })
  })

  it('moves to the nearest free side when the view is on top of a room', () => {
    const rooms = [room(0, 0, 10, 10)]
    const spot = findFreeSpot(rooms, 4, 4, { x: 8, y: 5 }) // nearer the right-hand side
    expect(overlap(box(spot, 4), rooms[0])).toBe(false)
    expect(spot.x).toBe(10) // flush against the right side
    expect(spot.y).toBeCloseTo(3, 6) // as near the middle of the view as that side allows
  })

  it('slides along the side it picks to line up with the view', () => {
    // the view is near the bottom edge of the room, over it: the nearest free place is just below, under the view
    expect(findFreeSpot([room(0, 0, 10, 10)], 4, 4, { x: 5, y: 9 })).toEqual({ x: 3, y: 10 })
  })

  it('never lands on any of several rooms, whichever way they are turned', () => {
    const rooms = [room(0, 0, 4, 4), room(4, 0, 4, 4), room(0, 4, 8, 4), room(10, 10, 6, 2, { rotation: 90 })] // the last is a 2 x 6 box once turned
    for (let x = -2; x <= 18; x += 2) {
      for (let y = -2; y <= 14; y += 2) {
        const spot = findFreeSpot(rooms, 4, 4, { x, y })
        rooms.forEach((r) => {
          const aabb = r.rotation === 90 ? { x: r.x + r.width / 2 - r.height / 2, y: r.y + r.height / 2 - r.width / 2, width: r.height, height: r.width } : r
          expect(overlap(box(spot, 4), aabb)).toBe(false)
        })
      }
    }
  })

  it('chooses the free place nearest the middle of the view', () => {
    const rooms = [room(0, 0, 10, 10)]
    const left = findFreeSpot(rooms, 4, 4, { x: 2, y: 5 })
    const right = findFreeSpot(rooms, 4, 4, { x: 8, y: 5 })
    expect(left.x).toBe(-4)
    expect(right.x).toBe(10)
  })
})
