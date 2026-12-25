import { describe, expect, it } from 'vitest'
import { adjacentWalls, partnerFor, repairSharedOpenings, resyncSharedOpenings, updateSharedOpening, withSharedOpening, withoutOpening } from './sharedOpenings'
import { INITIAL_ROOMS } from '../constants/initialLayout'

const walls = { top: true, right: true, bottom: true, left: true }
const room = (id, name, x, y, width, height, extra = {}) => ({ id, name, x, y, width, height, shape: 'rect', rotation: 0, walls, doors: [], windows: [], interiorWalls: [], furniture: [], ...extra })

// the shape of Bedroom 3, Toilet 2 and the passage in the sample house: a 12 x 8 bedroom whose top wall runs along an open
// passage (no walls) on the left 4 m and a 8 x 5 toilet on the right 8 m
const passage = () => room(1, 'Passage', 0, 0, 4, 5, { walls: { top: false, right: false, bottom: false, left: false } })
const toilet = () => room(2, 'Toilet', 4, 0, 8, 5)
const bedroom = (extra = {}) => room(3, 'Bedroom', 0, 5, 12, 8, extra)
const house = () => [passage(), toilet(), bedroom()]

const doorsOf = (rooms, name) => rooms.find((r) => r.name === name).doors
const door = (rooms, name, id = 'd') => doorsOf(rooms, name).find((d) => d.id === id)
const add = (rooms, offset, width = 1.2, id = 'd') => withSharedOpening(rooms, 3, 'top', 'doors', { id, offset, width })
const move = (rooms, offset, extra = {}) => updateSharedOpening(rooms, 3, 'doors', 'd', { offset, ...extra })
// where the door's middle is, in the house, along x: from the half in each room
const middleX = (rooms, name) => {
  const r = rooms.find((x) => x.name === name)
  const d = r.doors.find((x) => x.id === 'd')
  return r.x + d.offset * r.width
}

describe('which neighbour a doorway goes through to', () => {
  it('lists the neighbours along a wall with the stretch of it each covers', () => {
    const [toiletLink] = adjacentWalls(house(), bedroom(), 'top')
    expect(toiletLink.room.name).toBe('Toilet') // the passage has no walls, so it is not a neighbour at all
    expect(toiletLink.lo).toBeCloseTo(4 / 12, 9)
    expect(toiletLink.hi).toBe(1)
    expect(toiletLink.length).toBe(12)
  })

  it('has a partner for a doorway wholly over the toilet, and none for one over the passage or half over each', () => {
    const rooms = house()
    expect(partnerFor(rooms, bedroom(), 'top', 0.5, 1.2)?.room.name).toBe('Toilet') // x 5.4-6.6
    expect(partnerFor(rooms, bedroom(), 'top', 0.15, 1.2)).toBeNull() // x 1.2-2.4: over the passage
    expect(partnerFor(rooms, bedroom(), 'top', 4 / 12, 1.2)).toBeNull() // x 3.4-4.6: across the end of the toilet's wall
  })

  it('lets a doorway fit flush against the end of the stretch', () => {
    expect(partnerFor(house(), bedroom(), 'top', (4 + 0.6) / 12, 1.2)?.room.name).toBe('Toilet') // x 4-5.2
    expect(partnerFor(house(), bedroom(), 'top', 1 - 0.6 / 12, 1.2)?.room.name).toBe('Toilet') // pushed to the end of the wall: x 10.8-12
  })

  it('treats a doorway at the very start of a wall as the width it really is', () => {
    expect(partnerFor(house(), bedroom(), 'top', 0, 1.2)).toBeNull() // x 0-1.2, over the passage
  })
})

describe('a doorway slid along a wall that borders a room and open space', () => {
  it('is shared while it is over the room, with the two halves in the same place', () => {
    const rooms = add(house(), 0.5)
    expect(door(rooms, 'Toilet').wall).toBe('bottom')
    expect(middleX(rooms, 'Toilet')).toBeCloseTo(middleX(rooms, 'Bedroom'), 9)
    const slid = move(rooms, 0.45)
    expect(middleX(slid, 'Toilet')).toBeCloseTo(0.45 * 12, 9)
  })

  it('stops being shared the moment it leaves the room — the room is not left with a doorway pinned to the end of its wall', () => {
    let rooms = add(house(), 0.5)
    for (const offset of [0.45, 0.4, 0.35, 0.3, 0.25, 0.2, 0.1, 0]) {
      rooms = move(rooms, offset)
      const inToilet = doorsOf(rooms, 'Toilet').filter((d) => d.id === 'd')
      const wholeOverToilet = offset * 12 - 0.6 >= 4 - 1e-6
      expect(inToilet.length, `offset ${offset}`).toBe(wholeOverToilet ? 1 : 0)
      expect(door(rooms, 'Bedroom').offset).toBe(offset) // and the door itself moves freely all the way
    }
  })

  it('is shared again when slid back over the room, as the same door', () => {
    let rooms = move(add(house(), 0.5), 0.1)
    expect(doorsOf(rooms, 'Toilet')).toHaveLength(0)
    rooms = move(rooms, 0.6)
    expect(door(rooms, 'Toilet')).toMatchObject({ id: 'd', wall: 'bottom', width: 1.2 })
    expect(middleX(rooms, 'Toilet')).toBeCloseTo(0.6 * 12, 9)
  })

  it('is not shared when it is put over the passage in the first place', () => {
    const rooms = add(house(), 0.15)
    expect(doorsOf(rooms, 'Toilet')).toHaveLength(0)
    expect(doorsOf(rooms, 'Passage')).toHaveLength(0)
    expect(door(rooms, 'Bedroom').wall).toBe('top')
  })

  it('leaves the room when widening it makes it overhang the end of the stretch', () => {
    const rooms = add(house(), (4 + 0.7) / 12, 1.2) // x 4.1-5.3: just inside
    expect(doorsOf(rooms, 'Toilet')).toHaveLength(1)
    expect(doorsOf(move(rooms, (4 + 0.7) / 12, { width: 2 }), 'Toilet')).toHaveLength(0) // now x 3.7-5.7
  })

  it('keeps the other half\'s width and which way it opens in step while shared', () => {
    const rooms = move(add(house(), 0.6), 0.6, { width: 1.5, flip: true })
    expect(door(rooms, 'Toilet')).toMatchObject({ width: 1.5, flip: true })
  })

  it('moves a doorway edited from the toilet\'s side, and the bedroom\'s half follows it', () => {
    const rooms = add(house(), 0.6)
    const slid = updateSharedOpening(rooms, 2, 'doors', 'd', { offset: 0.5 }) // the toilet's wall is 8 m long: x = 4 + 4 = 8
    expect(middleX(slid, 'Bedroom')).toBeCloseTo(8, 9)
    expect(middleX(slid, 'Toilet')).toBeCloseTo(8, 9)
  })

  it('is removed from both halves together while it is shared', () => {
    const rooms = add(house(), 0.6)
    expect(doorsOf(withoutOpening(rooms, 'doors', 'd'), 'Toilet')).toHaveLength(0)
    expect(doorsOf(withoutOpening(rooms, 'doors', 'd'), 'Bedroom')).toHaveLength(0)
  })

  it('works the same for windows', () => {
    const rooms = withSharedOpening(house(), 3, 'top', 'windows', { id: 'w', offset: 0.6, width: 1, height: 1.2 })
    expect(rooms.find((r) => r.name === 'Toilet').windows[0]).toMatchObject({ id: 'w', wall: 'bottom', height: 1.2 })
    const slid = updateSharedOpening(rooms, 3, 'windows', 'w', { offset: 0.1 })
    expect(slid.find((r) => r.name === 'Toilet').windows).toHaveLength(0)
  })

  it('carries a window\'s sill and kind to the other half, and a change of sill after it', () => {
    const rooms = withSharedOpening(house(), 3, 'top', 'windows', { id: 'w', offset: 0.6, width: 1, height: 1.2, sill: 0.9, preset: 'sliding' })
    const half = (list) => list.find((r) => r.name === 'Toilet').windows[0]
    expect(half(rooms)).toMatchObject({ sill: 0.9, preset: 'sliding' })
    expect(half(updateSharedOpening(rooms, 3, 'windows', 'w', { sill: 0.3 })).sill).toBe(0.3)
  })
})

describe('rooms of any shape', () => {
  // the same, with a four-sided bedroom: its wall is matched to the toilet's by where the two lie flush
  const squareCorners = (w, h) => ({ tl: { x: 0, y: 0 }, tr: { x: w, y: 0 }, br: { x: w, y: h }, bl: { x: 0, y: h } })
  const quadHouse = () => [passage(), toilet(), { ...bedroom(), shape: 'quad', corners: squareCorners(12, 8) }]

  it('is shared over the toilet and not over the passage', () => {
    const over = withSharedOpening(quadHouse(), 3, 'top', 'doors', { id: 'd', offset: 0.7, width: 1.2 })
    expect(doorsOf(over, 'Toilet')).toHaveLength(1)
    const apart = withSharedOpening(quadHouse(), 3, 'top', 'doors', { id: 'd', offset: 0.1, width: 1.2 })
    expect(doorsOf(apart, 'Toilet')).toHaveLength(0)
  })

  it('follows the doorway out of the toilet\'s stretch as it slides', () => {
    let rooms = withSharedOpening(quadHouse(), 3, 'top', 'doors', { id: 'd', offset: 0.7, width: 1.2 })
    rooms = updateSharedOpening(rooms, 3, 'doors', 'd', { offset: 0.2 })
    expect(doorsOf(rooms, 'Toilet')).toHaveLength(0)
    rooms = updateSharedOpening(rooms, 3, 'doors', 'd', { offset: 0.8 })
    expect(doorsOf(rooms, 'Toilet')).toHaveLength(1)
  })
})

describe('realigning after a room is moved', () => {
  it('keeps a shared doorway lined up with the half in the neighbour', () => {
    const rooms = add(house(), 0.6)
    const nudged = rooms.map((r) => (r.name === 'Bedroom' ? { ...r, x: 0.5, width: 11.5 } : r))
    const synced = resyncSharedOpenings(nudged, nudged.find((r) => r.name === 'Bedroom'))
    expect(middleX(synced, 'Bedroom')).toBeCloseTo(middleX(synced, 'Toilet'), 6)
  })
})

describe('repairSharedOpenings', () => {
  // what the old behaviour left behind: the bedroom's door slid onto the passage, the toilet's half stuck at the end of its wall
  const stuck = () => {
    const rooms = add(house(), 0.5)
    return rooms.map((r) => {
      if (r.name === 'Bedroom') return { ...r, doors: r.doors.map((d) => ({ ...d, offset: 0.12 })) }
      if (r.name === 'Toilet') return { ...r, doors: r.doors.map((d) => ({ ...d, offset: 0 })) }
      return r
    })
  }

  it('takes out the toilet\'s stray half, and keeps the bedroom\'s door where it was put', () => {
    const mended = repairSharedOpenings(stuck())
    expect(doorsOf(mended, 'Toilet')).toHaveLength(0)
    expect(door(mended, 'Bedroom').offset).toBe(0.12)
  })

  it('does the same when the bedroom\'s door was pushed all the way to the end of the wall', () => {
    const rooms = stuck().map((r) => (r.name === 'Bedroom' ? { ...r, doors: r.doors.map((d) => ({ ...d, offset: 0 })) } : r))
    expect(doorsOf(repairSharedOpenings(rooms), 'Toilet')).toHaveLength(0)
  })

  it('leaves a properly shared doorway alone', () => {
    const rooms = add(house(), 0.6)
    expect(repairSharedOpenings(rooms)).toEqual(rooms)
  })

  it('leaves the sample house exactly as it is', () => {
    expect(repairSharedOpenings(INITIAL_ROOMS)).toEqual(INITIAL_ROOMS)
  })

  it('copes with things that are not a house', () => {
    expect(repairSharedOpenings(null)).toBeNull()
    expect(repairSharedOpenings([])).toEqual([])
  })
})
