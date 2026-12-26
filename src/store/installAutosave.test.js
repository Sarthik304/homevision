// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import installAutosave from './installAutosave'
import useHouseStore from './useHouseStore'
import useDesignsStore from './useDesignsStore'
import { readAutosave } from '../utils/autosave'
import useAutosaveStatus from './useAutosaveStatus'
import useToastStore from './useToastStore'
import { twoRoomState } from '../test/fixtureRooms'

const initialState = useHouseStore.getState()
let stop

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  useHouseStore.setState({ ...initialState, ...twoRoomState() }, true)
  useDesignsStore.setState({ sharedDesign: null })
  useAutosaveStatus.setState({ kept: true, warned: false })
  useToastStore.setState({ toast: null })
  stop = installAutosave(500)
})

afterEach(() => {
  stop()
  vi.useRealTimers()
})

describe('installAutosave', () => {
  it('says once, in a toast, when the browser will not keep the plan, and not at all when it does', () => {
    useHouseStore.getState().updateRoom(1, { name: 'Lounge' })
    vi.advanceTimersByTime(600)
    expect(useAutosaveStatus.getState().kept).toBe(true)
    expect(useToastStore.getState().toast).toBeNull()

    const failing = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    useHouseStore.getState().updateRoom(1, { name: 'Lounge 2' })
    vi.advanceTimersByTime(600)
    expect(useAutosaveStatus.getState().kept).toBe(false)
    expect(useToastStore.getState().toast.message).toMatch(/won't keep your plan on this device/)

    useToastStore.setState({ toast: null })
    useHouseStore.getState().updateRoom(1, { name: 'Lounge 3' })
    vi.advanceTimersByTime(600)
    expect(useToastStore.getState().toast).toBeNull() // (said once, not at every edit)
    failing.mockRestore()
  })

  it('saves shortly after an edit, not on every keystroke', () => {
    useHouseStore.getState().updateRoom(1, { name: 'Lounge' })
    vi.advanceTimersByTime(300)
    expect(readAutosave()).toBeNull() // still waiting for the edit to settle

    useHouseStore.getState().updateRoom(1, { name: 'Lounge 2' })
    vi.advanceTimersByTime(499)
    expect(readAutosave()).toBeNull()
    vi.advanceTimersByTime(2)
    expect(readAutosave().rooms[0].name).toBe('Lounge 2')
  })

  it('also saves the unit and dark mode', () => {
    useHouseStore.getState().setUnit('ft')
    useHouseStore.getState().toggleDarkMode()
    vi.advanceTimersByTime(600)
    expect(readAutosave()).toMatchObject({ unit: 'ft', darkMode: true })
  })

  it('also saves the colour of the light', () => {
    useHouseStore.getState().setLightTone('cold')
    vi.advanceTimersByTime(600)
    expect(readAutosave()).toMatchObject({ lightTone: 'cold' })
  })

  it('also saves whether room names are showing', () => {
    useHouseStore.getState().toggleRoomLabels()
    vi.advanceTimersByTime(600)
    expect(readAutosave()).toMatchObject({ roomLabels: false })
  })

  it('also saves which way north points', () => {
    useHouseStore.getState().setNorth(135)
    vi.advanceTimersByTime(600)
    expect(readAutosave()).toMatchObject({ north: 135 })
    useHouseStore.getState().setNorth(null)
    vi.advanceTimersByTime(600)
    expect(readAutosave().north).toBeNull()
  })

  it('also saves the plot, and its removal', () => {
    useHouseStore.getState().setPlot({ x: 0, y: 0, width: 9, height: 12 })
    vi.advanceTimersByTime(600)
    expect(readAutosave()).toMatchObject({ plot: { x: 0, y: 0, width: 9, height: 12 } })
    useHouseStore.getState().setPlot(null)
    vi.advanceTimersByTime(600)
    expect(readAutosave().plot).toBeNull()
  })

  it('also saves how far the walls are lowered in 3D', () => {
    useHouseStore.getState().setCutHeight(1.2)
    vi.advanceTimersByTime(600)
    expect(readAutosave()).toMatchObject({ cutHeight: 1.2 })
    useHouseStore.getState().setCutHeight(null)
    vi.advanceTimersByTime(600)
    expect(readAutosave().cutHeight).toBeNull()
  })

  it('also saves the brief for the architect', () => {
    useHouseStore.getState().setBrief({ adults: 2, mustHave: 'Parking' })
    vi.advanceTimersByTime(600)
    expect(readAutosave()).toMatchObject({ brief: { adults: 2, mustHave: 'Parking' } })
    useHouseStore.getState().setBrief(null)
    vi.advanceTimersByTime(600)
    expect(readAutosave().brief).toBeNull()
  })

  it('also saves whether the dimension lines are showing', () => {
    useHouseStore.getState().toggleDimensionLines()
    vi.advanceTimersByTime(600)
    expect(readAutosave()).toMatchObject({ dimensionLines: true })
  })

  it('does not save for changes that are not part of the house', () => {
    useHouseStore.getState().selectRoom(1)
    useHouseStore.getState().setActiveView('3d')
    vi.advanceTimersByTime(1000)
    expect(readAutosave()).toBeNull()
  })

  it('saves at once when the page is hidden, so the last edit is not lost', () => {
    useHouseStore.getState().updateRoom(1, { name: 'Last-second edit' })
    window.dispatchEvent(new Event('pagehide'))
    expect(readAutosave().rooms[0].name).toBe('Last-second edit')
  })

  it("never overwrites your own work with a design someone shared with you", () => {
    useHouseStore.getState().updateRoom(1, { name: 'Mine' })
    vi.advanceTimersByTime(600)

    useDesignsStore.setState({ sharedDesign: { id: 's', name: "Jane's" } })
    useHouseStore.getState().loadRooms([{ ...twoRoomState().rooms[1], name: "Jane's room" }])
    vi.advanceTimersByTime(600)

    expect(readAutosave().rooms[0].name).toBe('Mine')
  })

  it('stops saving once stopped', () => {
    stop()
    useHouseStore.getState().updateRoom(1, { name: 'After stop' })
    vi.advanceTimersByTime(1000)
    expect(readAutosave()).toBeNull()
  })
})

describe('startOver', () => {
  it('puts the sample layout back, frames it afresh, and forgets the saved copy', () => {
    useHouseStore.getState().updateRoom(1, { name: 'Edited' })
    vi.advanceTimersByTime(600)
    expect(readAutosave()).not.toBeNull()
    const before = useHouseStore.getState().layoutVersion

    useHouseStore.getState().startOver()

    expect(useHouseStore.getState().rooms).toBe(initialState.rooms)
    expect(useHouseStore.getState().layoutVersion).toBe(before + 1)
    expect(useHouseStore.getState().undo()).toBe(false) // a fresh start has no history
  })
})
