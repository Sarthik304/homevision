import { beforeEach, describe, expect, it } from 'vitest'
import { setUpTwoRoomHouse } from '../test/houseHarness'
import { stairRect } from '../utils/stairs'
import { standsOutside } from '../utils/stairsOutside'

// the two-room house: Living Room (id 1) is x 0 to 12, y 0 to 10 and Bedroom (id 2) is x 12 to 22 beside it, so Living Room's right-hand side is taken
const { store, getRoom, later } = setUpTwoRoomHouse()
const stairsOf = (id) => getRoom(id).stairs ?? []

describe('addStairsOutside', () => {
  it('puts a stair against the wall on the side asked for, outside the room, and says so', () => {
    const result = store().addStairsOutside(1, 'top')
    expect(result).toEqual({ ok: true, message: 'Added stairs outside Living Room, along its top side.' })
    const [stair] = stairsOf(1)
    expect(stair).toMatchObject({ direction: 's', width: 1, length: 4.5, finish: 'concrete', x: 5.5, y: -4.5 })
    expect(standsOutside(getRoom(1), stair)).toBe(true)
    expect(stairRect(getRoom(1), stair).y1).toBe(0)
  })

  it('does it on every side that is free, one stair each', () => {
    ;['top', 'bottom', 'left'].forEach((side) => {
      later()
      expect(store().addStairsOutside(1, side).ok).toBe(true)
    })
    expect(stairsOf(1).map((s) => s.direction)).toEqual(['s', 'n', 'e'])
  })

  it('is one undo step, and redo brings it back', () => {
    store().addStairsOutside(1, 'bottom')
    expect(stairsOf(1)).toHaveLength(1)
    expect(store().undo()).toBe(true)
    expect(stairsOf(1)).toHaveLength(0)
    expect('stairs' in getRoom(1) && getRoom(1).stairs.length > 0).toBe(false)
    expect(store().canUndo).toBe(false) // that was the only step
    expect(store().redo()).toBe(true)
    expect(stairsOf(1)).toHaveLength(1)
  })

  it('says why, adds nothing and leaves undo alone when another room fills the side', () => {
    const before = store().rooms
    const result = store().addStairsOutside(1, 'right') // Bedroom is flush against it
    expect(result.ok).toBe(false)
    expect(result.message).toBe('There is no free space along the right-hand side of Living Room: other rooms are in the way. Try another side, or move the rooms apart.')
    expect(store().rooms).toBe(before)
    expect(store().canUndo).toBe(false)
  })

  it('says to pick a room when there is none', () => {
    expect(store().addStairsOutside(999, 'top')).toEqual({ ok: false, message: 'Pick a room first.' })
    expect(store().addStairsOutside(undefined, 'top').ok).toBe(false)
  })

  it('says to pick a side when the side is not one', () => {
    const result = store().addStairsOutside(1, 'middle')
    expect(result.ok).toBe(false)
    expect(result.message).toMatch(/side/)
  })

  it('works for a room on a floor above, where the rooms below are no obstacle', () => {
    store().addLevel()
    const upper = store().rooms.find((r) => r.level === 1 && r.name === 'Bedroom')
    const result = store().addStairsOutside(upper.id, 'left') // (the upper Living Room is flush on its left)
    expect(result.ok).toBe(false)
    const ok = store().addStairsOutside(upper.id, 'right')
    expect(ok.ok).toBe(true)
    const stair = getRoom(upper.id).stairs[0]
    expect(stair.direction).toBe('w')
    expect(stairRect(getRoom(upper.id), stair).x0).toBe(upper.x + upper.width)
  })

  it('is a stair like any other: it can be edited, its look changed, and removed', () => {
    store().addStairsOutside(1, 'bottom')
    const [stair] = stairsOf(1)
    store().updateStairs(1, stair.id, { direction: 'e', rail: 'glass', risers: 'open' })
    expect(stairsOf(1)[0]).toMatchObject({ direction: 'e', rail: 'glass', risers: 'open', finish: 'concrete' })
    store().removeStairs(1, stair.id)
    expect(stairsOf(1)).toEqual([])
  })

  it('moves with its room', () => {
    store().addStairsOutside(1, 'bottom')
    const before = getRoom(1)
    const at = stairRect(before, stairsOf(1)[0])
    store().updateRoom(1, { x: before.x + 3 })
    const moved = stairRect(getRoom(1), stairsOf(1)[0])
    expect(moved.x0).toBeCloseTo(at.x0 + 3, 9)
    expect(moved.y0).toBeCloseTo(at.y0, 9)
  })
})

describe('a stair\'s look in the store', () => {
  beforeEach(() => store().addStairs(1))

  it('is kept when set, and the field goes when it is set back to the usual one', () => {
    const [stair] = stairsOf(1)
    store().updateStairs(1, stair.id, { finish: 'stone', rail: 'solid', risers: 'open' })
    expect(stairsOf(1)[0]).toMatchObject({ finish: 'stone', rail: 'solid', risers: 'open' })
    store().updateStairs(1, stair.id, { finish: 'wood', rail: 'bar', risers: 'closed' })
    ;['finish', 'rail', 'risers'].forEach((key) => expect(key in stairsOf(1)[0]).toBe(false))
  })

  it('refuses a value that is not one of the choices', () => {
    const [stair] = stairsOf(1)
    store().updateStairs(1, stair.id, { finish: 'gold', rail: 'chain', risers: 'half' })
    ;['finish', 'rail', 'risers'].forEach((key) => expect(key in stairsOf(1)[0]).toBe(false))
  })

  it('is kept when the stair is turned into another shape or its room is resized', () => {
    const [stair] = stairsOf(1)
    store().updateStairs(1, stair.id, { finish: 'steel', turn: 'left', length: 2.4 })
    store().updateRoom(1, { width: 14 })
    expect(stairsOf(1)[0]).toMatchObject({ finish: 'steel', turn: 'left' })
  })
})
