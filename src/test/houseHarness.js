import { afterEach, beforeEach, vi } from 'vitest'
import useHouseStore from '../store/useHouseStore'
import { twoRoomState } from './fixtureRooms'

const initialState = useHouseStore.getState()

// the two-room plan in the store, opened the way a saved design is (empty history, nothing selected), every other setting back at its start
export function resetTwoRoomHouse() {
  useHouseStore.setState({ ...initialState, ...twoRoomState() }, true)
  useHouseStore.getState().loadRooms(useHouseStore.getState().rooms)
}

// Set-up shared by the house-store tests: that plan on a fake clock at a fixed time. Edits within half a second of each other are one
// undo step, so `later()` moves the clock between them. `extra` runs at the end of each beforeEach, for a test file's own resets.
export function setUpTwoRoomHouse(extra) {
  const store = () => useHouseStore.getState()
  let now
  beforeEach(() => {
    vi.useFakeTimers()
    now = new Date('2026-01-01T00:00:00Z').getTime()
    vi.setSystemTime(now)
    resetTwoRoomHouse()
    extra?.()
  })
  afterEach(() => vi.useRealTimers())
  return {
    store,
    getRoom: (id) => store().rooms.find((r) => r.id === id),
    later: (ms = 1000) => vi.setSystemTime((now += ms)),
  }
}
