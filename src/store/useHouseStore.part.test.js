import { describe, expect, it } from 'vitest'
import useHouseStore from './useHouseStore'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { firstFloorWithRooms } from '../utils/planPart'

describe('opening a plan on the right floor', () => {
  it('opens a whole plan on the ground floor, as before', () => {
    useHouseStore.getState().loadRooms(INITIAL_ROOMS)
    expect(useHouseStore.getState().activeLevel).toBe(0)
  })

  it('opens a part that is only from the first floor on the first floor, not on an empty ground floor', () => {
    useHouseStore.getState().loadRooms([{ ...INITIAL_ROOMS[0], level: 1 }, { ...INITIAL_ROOMS[1], level: 2 }])
    expect(useHouseStore.getState().activeLevel).toBe(1)
    useHouseStore.getState().loadRooms(INITIAL_ROOMS)
  })

  it('is the ground floor for a blank plan', () => {
    expect(firstFloorWithRooms([])).toBe(0)
  })
})
