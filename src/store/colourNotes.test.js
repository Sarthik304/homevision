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

describe('names and codes for colours', () => {
  it('writes a name and code next to a colour of the room, without touching the colour', () => {
    const colour = getRoom(1).wallColor
    store().setColourNote(1, colour, { name: 'Warm white', code: 'AP 7841' })
    expect(getRoom(1).colourNames).toEqual({ [colour]: { name: 'Warm white', code: 'AP 7841' } })
    expect(getRoom(1).wallColor).toBe(colour)
    expect(getRoom(2).colourNames).toBeUndefined()
    store().setColourNote(1, colour, { name: '', code: '' })
    expect('colourNames' in getRoom(1)).toBe(false)
  })

  it('uses a wall colour in other rooms, with its name, and leaves their walls that have colours of their own alone', () => {
    store().updateWallColor(2, 'top', '#ff0000')
    store().setColourNote(1, getRoom(1).wallColor, { name: 'Warm white' })
    store().copyColourToRooms([2], 'wallColor', getRoom(1).wallColor, { name: 'Warm white' })
    expect(getRoom(2).wallColor).toBe(getRoom(1).wallColor)
    expect(getRoom(2).colourNames).toEqual({ [getRoom(1).wallColor]: { name: 'Warm white' } })
    expect(getRoom(2).wallColors).toEqual({ top: '#ff0000' })
    expect(getRoom(1).floorColor).toBe('#c8a882')
  })

  it('uses a floor colour and an outside colour the same way, and does nothing for a colour or part that is not one', () => {
    store().copyColourToRooms([1, 2], 'floorColor', '#AABBCC')
    expect([getRoom(1).floorColor, getRoom(2).floorColor]).toEqual(['#aabbcc', '#aabbcc'])
    store().copyColourToRooms([2], 'exteriorColor', '#112233')
    expect(getRoom(2).exteriorColor).toBe('#112233')
    const before = store().rooms
    store().copyColourToRooms([2], 'wallColor', 'blueish')
    store().copyColourToRooms([2], 'name', '#112233')
    expect(store().rooms).toBe(before)
  })
})

describe('a named floor finish', () => {
  const marble = { key: 'white-marble', name: 'White marble', material: 'marble', colour: '#f4f2ef' }

  it('sets the floor pattern and colour of the rooms, and writes its name next to the colour', () => {
    store().applyFloorFinish([1, 2], marble)
    ;[1, 2].forEach((id) => {
      expect(getRoom(id)).toMatchObject({ floorMaterial: 'marble', floorColor: '#f4f2ef' })
      expect(getRoom(id).colourNames).toEqual({ '#f4f2ef': { name: 'White marble' } })
    })
  })

  it('touches only the rooms it was given, and undo puts the floor back', () => {
    const before = getRoom(2)
    store().applyFloorFinish([1], marble)
    expect(getRoom(2)).toBe(before)
    store().undo()
    expect(getRoom(1).floorMaterial).toBeUndefined()
    expect(getRoom(1).floorColor).toBe('#c8a882')
  })

  it('does nothing for a finish that is not one a floor can have', () => {
    const rooms = store().rooms
    store().applyFloorFinish([1], { ...marble, material: 'lava' })
    store().applyFloorFinish([1], { ...marble, colour: 'blueish' })
    store().applyFloorFinish([1], undefined)
    expect(store().rooms).toBe(rooms)
  })
})
