import { describe, expect, it } from 'vitest'
import { setUpTwoRoomHouse } from '../test/houseHarness'
import { fromStoredPlan, toStoredPlan } from '../utils/storedPlan'
import { flipRoomContent } from '../utils/flipRoom'
import { copyRooms } from '../utils/copyRooms'

const { store, getRoom, later } = setUpTwoRoomHouse()

describe('paint finishes on rooms', () => {
  it('puts a paint finish on the inside of the rooms asked for, and leaves the others and the wall colour alone', () => {
    const colour = getRoom(1).wallColor
    store().applyPaintFinish([1], 'inside', 'gloss')
    expect(getRoom(1).wallPaint).toBe('gloss')
    expect('outerPaint' in getRoom(1)).toBe(false)
    expect(getRoom(1).wallColor).toBe(colour)
    expect('wallPaint' in getRoom(2)).toBe(false)
  })

  it('keeps the two sides apart, and changes either on its own', () => {
    store().applyPaintFinish([1, 2], 'inside', 'satin')
    store().applyPaintFinish([1], 'outside', 'sand')
    expect([getRoom(1).wallPaint, getRoom(1).outerPaint]).toEqual(['satin', 'sand'])
    expect([getRoom(2).wallPaint, 'outerPaint' in getRoom(2)]).toEqual(['satin', false])
    store().applyPaintFinish([1], 'inside', 'velvet')
    expect([getRoom(1).wallPaint, getRoom(1).outerPaint]).toEqual(['velvet', 'sand'])
  })

  it('writes nothing for matt paint: the field goes, as if there had never been one', () => {
    store().applyPaintFinish([1], 'inside', 'metallic')
    store().applyPaintFinish([1], 'inside', null)
    expect('wallPaint' in getRoom(1)).toBe(false)
    store().applyPaintFinish([1], 'outside', 'peel')
    store().applyPaintFinish([1], 'outside', 'matt')
    expect('outerPaint' in getRoom(1)).toBe(false)
  })

  it('refuses a finish that is not one of ours, and a wall finish is not a paint finish', () => {
    store().applyPaintFinish([1], 'inside', 'gloss')
    store().applyPaintFinish([1], 'inside', 'chrome')
    expect('wallPaint' in getRoom(1)).toBe(false)
    store().applyPaintFinish([1], 'inside', 'brick')
    expect('wallPaint' in getRoom(1)).toBe(false)
    store().applyPaintFinish([99], 'inside', 'gloss') // (no such room: nothing happens)
    expect(store().rooms).toHaveLength(2)
  })

  it('takes the wall finish (brick...) off the side it is put on, and only that side, as a side has one or the other', () => {
    store().applyWallFinish([1], 'inside', 'brick')
    store().applyWallFinish([1], 'outside', 'stone')
    store().applyPaintFinish([1], 'inside', 'satin')
    expect(getRoom(1).wallPaint).toBe('satin')
    expect('wallFinish' in getRoom(1)).toBe(false)
    expect(getRoom(1).outerFinish).toBe('stone')
    store().applyPaintFinish([1], 'outside', null) // (matt takes a finish away too: it is plain paint)
    expect('outerFinish' in getRoom(1)).toBe(false)
  })

  it('is taken off the side a wall finish is put on, and is kept when plain paint is asked for', () => {
    store().applyPaintFinish([1], 'inside', 'gloss')
    store().applyPaintFinish([1], 'outside', 'sand')
    store().applyWallFinish([1], 'inside', null) // (plain paint: nothing to take off but a finish)
    expect([getRoom(1).wallPaint, getRoom(1).outerPaint]).toEqual(['gloss', 'sand'])
    store().applyWallFinish([1], 'inside', 'tiles')
    expect('wallPaint' in getRoom(1)).toBe(false)
    expect(getRoom(1).wallFinish).toBe('tiles')
    expect(getRoom(1).outerPaint).toBe('sand')
  })

  it('is one undo step, and comes back with redo', () => {
    later()
    store().applyPaintFinish([1, 2], 'inside', 'velvet')
    store().undo()
    expect('wallPaint' in getRoom(1)).toBe(false)
    expect('wallPaint' in getRoom(2)).toBe(false)
    store().redo()
    expect([getRoom(1).wallPaint, getRoom(2).wallPaint]).toEqual(['velvet', 'velvet'])
  })

  it('travels with a plan file, a link and a saved design (as the stored plan), and bad keys are matt when it is read', () => {
    store().applyPaintFinish([1], 'inside', 'gloss')
    store().applyPaintFinish([1], 'outside', 'stipple')
    const stored = JSON.parse(JSON.stringify(toStoredPlan(store().rooms, null)))
    const back = fromStoredPlan(stored).rooms.find((r) => r.id === 1)
    expect([back.wallPaint, back.outerPaint]).toEqual(['gloss', 'stipple'])
    const ruined = JSON.parse(JSON.stringify(stored))
    ;(ruined.rooms ?? ruined).find((r) => r.id === 1).wallPaint = 'chrome'
    expect('wallPaint' in fromStoredPlan(ruined).rooms.find((r) => r.id === 1)).toBe(false)
  })

  it('goes with a flipped room and with copies of a room', () => {
    store().applyPaintFinish([1], 'inside', 'satin')
    store().applyPaintFinish([1], 'outside', 'peel')
    const room = getRoom(1)
    ;['x', 'y'].forEach((axis) => {
      const flipped = flipRoomContent(room, axis)
      expect([flipped.wallPaint, flipped.outerPaint]).toEqual(['satin', 'peel'])
    })
    const { copies } = copyRooms(store().rooms, [1], { count: 2 })
    expect(copies.map((c) => [c.wallPaint, c.outerPaint])).toEqual([['satin', 'peel'], ['satin', 'peel']])
    const { copies: mirrored } = copyRooms(store().rooms, [1], { mirror: true })
    expect([mirrored[0].wallPaint, mirrored[0].outerPaint]).toEqual(['satin', 'peel'])
  })
})
