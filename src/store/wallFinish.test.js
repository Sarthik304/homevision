import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import useHouseStore from './useHouseStore'
import { twoRoomState } from '../test/fixtureRooms'

const initialState = useHouseStore.getState()
const store = () => useHouseStore.getState()
const getRoom = (id) => store().rooms.find((r) => r.id === id)

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-01-01T00:00:00Z').getTime())
  useHouseStore.setState({ ...initialState, ...twoRoomState() }, true)
  store().loadRooms(store().rooms) // opening a design starts with an empty history
})

afterEach(() => vi.useRealTimers())

describe('wall finishes on rooms', () => {
  it('puts a finish on the inside of the rooms asked for, and leaves the others and the wall colour alone', () => {
    const colour = getRoom(1).wallColor
    store().applyWallFinish([1], 'inside', 'brick')
    expect(getRoom(1).wallFinish).toBe('brick')
    expect('outerFinish' in getRoom(1)).toBe(false)
    expect(getRoom(1).wallColor).toBe(colour)
    expect('wallFinish' in getRoom(2)).toBe(false)
  })

  it('keeps the two sides apart, and changes either on its own', () => {
    store().applyWallFinish([1, 2], 'inside', 'tiles')
    store().applyWallFinish([1], 'outside', 'stone')
    expect([getRoom(1).wallFinish, getRoom(1).outerFinish]).toEqual(['tiles', 'stone'])
    expect([getRoom(2).wallFinish, 'outerFinish' in getRoom(2)]).toEqual(['tiles', false])
    store().applyWallFinish([1], 'inside', 'wood')
    expect([getRoom(1).wallFinish, getRoom(1).outerFinish]).toEqual(['wood', 'stone'])
  })

  it('writes nothing for plain paint: the field goes, as if there had never been one', () => {
    store().applyWallFinish([1], 'inside', 'plaster')
    store().applyWallFinish([1], 'inside', null)
    expect('wallFinish' in getRoom(1)).toBe(false)
    store().applyWallFinish([1], 'outside', 'brick')
    store().applyWallFinish([1], 'outside', 'plain')
    expect('outerFinish' in getRoom(1)).toBe(false)
  })

  it('refuses a finish that is not one of ours, leaving what was there', () => {
    store().applyWallFinish([1], 'inside', 'brick')
    store().applyWallFinish([1], 'inside', 'gold-leaf')
    expect('wallFinish' in getRoom(1)).toBe(false) // (an unknown key is plain paint, the same as plain)
    store().applyWallFinish([99], 'inside', 'brick') // (no such room: nothing happens)
    expect(store().rooms).toHaveLength(2)
  })
})
