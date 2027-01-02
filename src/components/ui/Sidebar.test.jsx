// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent, within, act } from '@testing-library/react'
import Sidebar from './Sidebar'
import useHouseStore from '../../store/useHouseStore'
import { twoRoomState } from '../../test/fixtureRooms'
import { roundDisplayLength } from '../../utils/units'
import { openAllSections } from '../../test/openSections'

const LIVING_ROOM_ID = 1
const BEDROOM_ID = 2

const initialState = useHouseStore.getState()

beforeEach(() => {
  openAllSections(['copy-flip']) // (it has a live status line of its own: these tests look for the one they cause)
  useHouseStore.setState({ ...initialState, ...twoRoomState() }, true)
})

function getRoom(id) {
  return useHouseStore.getState().rooms.find((r) => r.id === id)
}

describe('room list and selection', () => {
  it('shows a placeholder and no editor when nothing is selected', () => {
    render(<Sidebar />)
    expect(screen.getByText('Living Room')).toBeInTheDocument()
    expect(screen.getByText('Bedroom')).toBeInTheDocument()
    expect(screen.getByText('Click a room to edit it')).toBeInTheDocument()
    expect(screen.queryByText(/^Edit:/)).not.toBeInTheDocument()
  })

  it('clicking a room in the list selects it and opens its editor', () => {
    render(<Sidebar />)
    fireEvent.click(screen.getByText('Living Room'))

    expect(useHouseStore.getState().selectedRoomId).toBe(LIVING_ROOM_ID)
    expect(screen.getByText('Edit: Living Room')).toBeInTheDocument()
  })
})

describe('editing a selected room', () => {
  beforeEach(() => {
    useHouseStore.getState().selectRoom(LIVING_ROOM_ID)
  })

  it('renaming the room updates the store', () => {
    render(<Sidebar />)
    const nameInput = screen.getByDisplayValue('Living Room')
    fireEvent.change(nameInput, { target: { value: 'Great Room' } })

    expect(getRoom(LIVING_ROOM_ID).name).toBe('Great Room')
  })

  it('changing width/height updates the room', () => {
    render(<Sidebar />)
    const widthInput = screen.getByDisplayValue(12)
    fireEvent.change(widthInput, { target: { value: '8' } })

    expect(getRoom(LIVING_ROOM_ID).width).toBe(8)
  })

  it('clamps width/height to MIN_ROOM_SIZE once the field is blurred', () => {
    render(<Sidebar />)
    const widthInput = screen.getByDisplayValue(12)
    fireEvent.change(widthInput, { target: { value: '0' } })
    fireEvent.blur(widthInput)

    expect(getRoom(LIVING_ROOM_ID).width).toBe(1) // MIN_ROOM_SIZE
  })

  it('does not clamp mid-keystroke, so a multi-digit feet value can be typed', () => {
    useHouseStore.setState({ unit: 'ft' })
    render(<Sidebar />)
    const widthInput = screen.getByDisplayValue(roundDisplayLength(12, 'ft'))

    // Typing "12" one keystroke at a time: the first "1" (~0.3m) is below MIN_ROOM_SIZE (1m).
    // It must not be clamped/overwritten before the second keystroke lands.
    fireEvent.change(widthInput, { target: { value: '1' } })
    fireEvent.change(widthInput, { target: { value: '12' } })

    expect(widthInput.value).toBe('12')
  })

  it('toggling a wall off removes it from the doorway/window wall choices', () => {
    render(<Sidebar />)
    const topWallButton = screen.getByRole('button', { name: /Top wall/ })
    expect(topWallButton.textContent).toContain('✓')

    fireEvent.click(topWallButton)

    expect(getRoom(LIVING_ROOM_ID).walls.top).toBe(false)
    const doorwaysLabel = screen.getByText('Doorways')
    const doorwaysSection = within(doorwaysLabel.parentElement)
    const wallSelect = doorwaysSection.getByRole('combobox', { name: 'Wall for the new doorways' })
    const optionValues = within(wallSelect)
      .getAllByRole('option')
      .map((o) => o.value)
    expect(optionValues).not.toContain('top')
  })

  it('deleting the room asks for confirmation, then clears it from the list and the selection', () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: 'Delete room' }))

    expect(confirmSpy).toHaveBeenCalled()
    expect(getRoom(LIVING_ROOM_ID)).toBeUndefined()
    expect(useHouseStore.getState().selectedRoomId).toBeNull()
    expect(screen.queryByText('Living Room')).not.toBeInTheDocument()
    confirmSpy.mockRestore()
  })

  it('declining the confirmation leaves the room untouched', () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: 'Delete room' }))

    expect(getRoom(LIVING_ROOM_ID)).toBeDefined()
    expect(useHouseStore.getState().selectedRoomId).toBe(LIVING_ROOM_ID)
    confirmSpy.mockRestore()
  })
})

describe('the plot', () => {
  it('offers to add a plot, and puts nothing else in the way, while there is none', () => {
    render(<Sidebar />)
    expect(screen.getByRole('button', { name: 'Add a plot' })).toBeInTheDocument()
    expect(screen.queryByRole('table', { name: 'Plot' })).not.toBeInTheDocument()
    expect(screen.queryByText('Open space outside')).not.toBeInTheDocument()
  })

  it('adds a plot from the card, which the Area card then reports on', () => {
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: 'Add a plot' }))
    fireEvent.click(screen.getByRole('button', { name: 'Add the plot' }))
    const plot = useHouseStore.getState().plot
    expect(plot).not.toBeNull()
    expect(plot.width).toBeGreaterThan(22) // round both rooms, which are 22 m wide together
    expect(screen.getByLabelText('Plot width in metres')).toBeInTheDocument()
    expect(within(screen.getByRole('table', { name: 'Plot' })).getByText('Open space outside')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Remove the plot' }))
    expect(useHouseStore.getState().plot).toBeNull()
    expect(screen.getByRole('button', { name: 'Add a plot' })).toBeInTheDocument()
  })

  it('warns about a room that is moved out past the plot', () => {
    useHouseStore.getState().setPlot({ x: 0, y: 0, width: 22, height: 10 })
    render(<Sidebar />)
    expect(screen.queryByText(/is outside the plot/)).not.toBeInTheDocument()
    act(() => useHouseStore.getState().updateRoom(BEDROOM_ID, { x: 14 }))
    expect(screen.getByText(/Bedroom is outside the plot by/)).toBeInTheDocument()
  })
})

describe('locking a room', () => {
  beforeEach(() => {
    useHouseStore.getState().selectRoom(LIVING_ROOM_ID)
  })

  it('"Lock this room" locks it, marks it in the list, and "Unlock this room" undoes it', () => {
    render(<Sidebar />)
    expect(screen.queryByText(/Lock it to stop it being moved or resized by accident/)).not.toBeInTheDocument() // (said in the Help)
    expect(screen.queryByRole('img', { name: 'locked' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Lock this room' }))
    expect(getRoom(LIVING_ROOM_ID).locked).toBe(true)
    expect(screen.queryByText(/dragging will not move, resize or turn it/)).not.toBeInTheDocument()
    expect(within(screen.getByRole('button', { name: /^Living Room/ })).getByRole('img', { name: 'locked' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Unlock this room' }))
    expect(getRoom(LIVING_ROOM_ID).locked).toBeUndefined()
    expect(screen.queryByRole('img', { name: 'locked' })).not.toBeInTheDocument()
  })

  it('cannot be deleted while locked, and the button says to unlock it first', () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)
    useHouseStore.getState().setRoomLocked(LIVING_ROOM_ID, true)
    render(<Sidebar />)
    const button = screen.getByRole('button', { name: 'Delete room' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('title', 'Unlock this room to delete it')
    fireEvent.click(button)
    expect(confirmSpy).not.toHaveBeenCalled()
    expect(getRoom(LIVING_ROOM_ID)).toBeDefined()
    confirmSpy.mockRestore()
  })

  it('still lets the room be renamed and its details typed in (the lock is against dragging)', () => {
    useHouseStore.getState().setRoomLocked(LIVING_ROOM_ID, true)
    render(<Sidebar />)
    fireEvent.change(screen.getByLabelText('Room name'), { target: { value: 'Lounge' } })
    expect(getRoom(LIVING_ROOM_ID)).toMatchObject({ name: 'Lounge', locked: true })
  })
})

describe('unit toggle', () => {
  beforeEach(() => {
    useHouseStore.getState().selectRoom(LIVING_ROOM_ID)
  })

  it('switching to feet relabels the width field and shows the converted value', () => {
    render(<Sidebar />)
    act(() => useHouseStore.getState().setUnit('ft'))

    expect(screen.getByText('Width (ft)')).toBeInTheDocument()
    // Living Room is 12m wide -> 12 / 0.3048 = 39.3700... -> rounded to 2 decimals for feet
    expect(screen.getByDisplayValue(39.37)).toBeInTheDocument()
  })

  it('typing a feet value stores the equivalent in meters', () => {
    render(<Sidebar />)
    act(() => useHouseStore.getState().setUnit('ft'))

    fireEvent.change(screen.getByDisplayValue(39.37), { target: { value: '10' } })

    expect(getRoom(LIVING_ROOM_ID).width).toBeCloseTo(3.048)
  })
})

describe('doorways', () => {
  beforeEach(() => {
    useHouseStore.getState().selectRoom(LIVING_ROOM_ID)
  })

  it('adding a door shows it with a position slider, and removing it clears it', () => {
    render(<Sidebar />)
    const doorwaysSection = within(screen.getByText('Doorways').parentElement)
    fireEvent.click(doorwaysSection.getByRole('button', { name: '+ Add' }))

    expect(getRoom(LIVING_ROOM_ID).doors).toHaveLength(1)
    expect(screen.getByText('Start')).toBeInTheDocument()
    expect(screen.getByText('End')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Remove doorways' }))
    expect(getRoom(LIVING_ROOM_ID).doors).toHaveLength(0)
  })

  it("adding a door on Living Room's shared wall mirrors one into Bedroom", () => {
    render(<Sidebar />)
    const doorwaysSection = within(screen.getByText('Doorways').parentElement)
    fireEvent.change(doorwaysSection.getByRole('combobox', { name: 'Wall for the new doorways' }), { target: { value: 'right' } })
    fireEvent.click(doorwaysSection.getByRole('button', { name: '+ Add' }))

    expect(getRoom(LIVING_ROOM_ID).doors).toHaveLength(1)
    expect(getRoom(BEDROOM_ID).doors).toHaveLength(1)
  })

  it('typing a negative door width is clamped to the minimum on blur, instead of storing a negative value', () => {
    render(<Sidebar />)
    const doorwaysSection = within(screen.getByText('Doorways').parentElement)
    fireEvent.click(doorwaysSection.getByRole('button', { name: '+ Add' }))

    const widthInput = screen.getByDisplayValue(0.9)
    fireEvent.change(widthInput, { target: { value: '-5' } })
    expect(getRoom(LIVING_ROOM_ID).doors[0].width).toBe(-5) // not yet clamped mid-type

    fireEvent.blur(widthInput)
    expect(getRoom(LIVING_ROOM_ID).doors[0].width).toBe(0.3) // clamped to minWidth
  })
})

describe('adding and removing rooms', () => {
  it('"+ Add room" appends a new room to the list', () => {
    render(<Sidebar />)
    const before = useHouseStore.getState().rooms.length

    fireEvent.click(screen.getByRole('button', { name: '+ Add room' }))

    expect(useHouseStore.getState().rooms).toHaveLength(before + 1)
  })

  it('a room just added has its name field focused and selected, ready to be renamed', () => {
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: '+ Add room' }))

    const field = screen.getByLabelText('Room name')
    expect(document.activeElement).toBe(field)
    expect(field.selectionStart).toBe(0)
    expect(field.selectionEnd).toBe(field.value.length)
  })

  it('"+ Add open area (no walls)" appends a room with every wall off', () => {
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: '+ Add open area (no walls)' }))

    const rooms = useHouseStore.getState().rooms
    const floor = rooms[rooms.length - 1]
    expect(Object.values(floor.walls).every((present) => present === false)).toBe(true)
  })
})

describe('Tidy up rooms', () => {
  it('says so when everything is already lined up', () => {
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: 'Tidy up rooms' }))
    expect(screen.getByRole('status')).toHaveTextContent('Everything is already lined up.')
  })

  it('lines up rooms that are a few centimetres off and says how many', () => {
    useHouseStore.setState({ rooms: useHouseStore.getState().rooms.map((r) => (r.id === BEDROOM_ID ? { ...r, x: 12.07 } : r)) })
    render(<Sidebar />)

    fireEvent.click(screen.getByRole('button', { name: 'Tidy up rooms' }))

    expect(screen.getByRole('status')).toHaveTextContent('Lined up 1 room.')
    expect(getRoom(BEDROOM_ID).x).toBeCloseTo(12, 6)
  })
})

describe('Floors', () => {
  const levelButtons = () => screen.getAllByRole('button').filter((b) => /^(Ground floor|Level \d)$/.test(b.textContent))

  it('starts with one floor and offers to add another above', () => {
    render(<Sidebar />)
    expect(levelButtons().map((b) => b.textContent)).toEqual(['Ground floor'])
    expect(screen.queryByRole('button', { name: 'Remove this floor' })).not.toBeInTheDocument() // nothing to remove yet
    expect(screen.getByRole('button', { name: '+ Add a floor above' })).toBeInTheDocument()
  })

  it('adds a floor, switches to it, and lists only that floor\'s rooms', () => {
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: '+ Add a floor above' }))

    expect(levelButtons().map((b) => b.textContent)).toEqual(['Ground floor', 'Level 1'])
    expect(screen.getByRole('button', { name: 'Level 1' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Showing Level 1')).toBeInTheDocument()
    expect(screen.getAllByText('Living Room')).toHaveLength(1) // upstairs' copy; the ground floor's is not listed now
  })

  it('goes back to the ground floor', () => {
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: '+ Add a floor above' }))
    fireEvent.click(screen.getByRole('button', { name: 'Ground floor' }))
    expect(useHouseStore.getState().activeLevel).toBe(0)
    expect(screen.getByRole('button', { name: 'Ground floor' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('asks before removing a floor, and removes it when told to', () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: '+ Add a floor above' }))

    fireEvent.click(screen.getByRole('button', { name: 'Remove this floor' }))
    expect(confirmSpy).toHaveBeenCalledTimes(1)
    expect(useHouseStore.getState().rooms).toHaveLength(4) // declined: nothing removed

    confirmSpy.mockReturnValue(true)
    fireEvent.click(screen.getByRole('button', { name: 'Remove this floor' }))
    expect(useHouseStore.getState().rooms).toHaveLength(2)
    confirmSpy.mockRestore()
  })
})

describe('doors that open the other way', () => {
  it('has a checkbox on each doorway that flips the door in the store', () => {
    render(<Sidebar />)
    fireEvent.click(screen.getByText('Living Room'))
    fireEvent.click(within(screen.getByText('Doorways').parentElement).getByRole('button', { name: '+ Add' }))
    const [door] = getRoom(LIVING_ROOM_ID).doors
    const checkbox = screen.getByLabelText('Opens the other way')
    expect(checkbox).not.toBeChecked()
    fireEvent.click(checkbox)
    expect(getRoom(LIVING_ROOM_ID).doors[0]).toMatchObject({ id: door.id, flip: true })
    expect(screen.getByLabelText('Opens the other way')).toBeChecked()
    fireEvent.click(screen.getByLabelText('Opens the other way'))
    expect(getRoom(LIVING_ROOM_ID).doors[0].flip).toBe(false)
  })

  it('does not offer it on an open doorway, which has no door to swing', () => {
    render(<Sidebar />)
    fireEvent.click(screen.getByText('Living Room'))
    const doorways = within(screen.getByText('Doorways').parentElement)
    fireEvent.change(doorways.getByRole('combobox', { name: 'Kind of door to add' }), { target: { value: 'open' } })
    fireEvent.click(doorways.getByRole('button', { name: '+ Add' }))
    expect(getRoom(LIVING_ROOM_ID).doors.at(-1)).toMatchObject({ preset: 'open', width: 1.2 })
    expect(screen.getByText('Open doorway · Top')).toBeInTheDocument()
    expect(screen.queryByLabelText('Opens the other way')).not.toBeInTheDocument()
    expect(screen.getAllByLabelText('Position along the wall')).toHaveLength(1) // it can still be moved along the wall
  })

  it('offers it on doors only, not on windows', () => {
    render(<Sidebar />)
    fireEvent.click(screen.getByText('Living Room'))
    fireEvent.click(within(screen.getByText('Windows').parentElement).getByRole('button', { name: '+ Add' }))
    expect(screen.queryByLabelText('Opens the other way')).not.toBeInTheDocument()
  })
})

describe('a room with no walls at all', () => {
  beforeEach(() => {
    const { toggleWall, selectRoom } = useHouseStore.getState()
    ;['top', 'right', 'bottom', 'left'].forEach((key) => toggleWall(LIVING_ROOM_ID, key))
    selectRoom(LIVING_ROOM_ID)
  })

  it('says why a doorway or window cannot go in yet, and offers a way to give it a wall, never just a refusal', () => {
    render(<Sidebar />)
    expect(screen.queryByText(/No walls to place one on/)).not.toBeInTheDocument()
    expect(screen.getByText('No wall for a doorway yet.')).toBeInTheDocument()
    expect(screen.getByText('No wall for a window yet.')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Switch on the top wall' })).toHaveLength(2) // once under doorways, once under windows
    expect(screen.getAllByRole('button', { name: 'Add a partial wall inside the room' })).toHaveLength(2)
  })

  it('switches a wall back on, and then the usual way to add a doorway is there', () => {
    render(<Sidebar />)
    fireEvent.click(screen.getAllByRole('button', { name: 'Switch on the left wall' })[0])
    expect(getRoom(LIVING_ROOM_ID).walls.left).toBe(true)
    expect(screen.queryByText('No wall for a doorway yet.')).not.toBeInTheDocument()
    const doorways = within(screen.getByText('Doorways').parentElement)
    fireEvent.click(doorways.getByRole('button', { name: '+ Add' }))
    expect(getRoom(LIVING_ROOM_ID).doors[0]).toMatchObject({ wall: 'left' })
  })

  it('adds a partial wall inside the room, which has its own card with its own doors and windows', () => {
    render(<Sidebar />)
    expect(getRoom(LIVING_ROOM_ID).interiorWalls).toHaveLength(0)
    fireEvent.click(screen.getAllByRole('button', { name: 'Add a partial wall inside the room' })[0])
    expect(getRoom(LIVING_ROOM_ID).interiorWalls).toHaveLength(1)
    expect(screen.queryByText(/already: a doorway can go on it/)).not.toBeInTheDocument() // (said in the Help)
    expect(screen.getByRole('button', { name: '+ Add door' })).toBeInTheDocument() // on the partial wall's own card
  })
})

describe('openings in the sidebar', () => {
  beforeEach(() => {
    useHouseStore.getState().selectRoom(LIVING_ROOM_ID)
  })

  it('gives a window a width and a height, and no position slider (a doorway has the slider)', () => {
    render(<Sidebar />)
    fireEvent.click(within(screen.getByText('Windows').parentElement).getByRole('button', { name: '+ Add' }))
    expect(screen.getByRole('spinbutton', { name: 'Width' })).toBeInTheDocument()
    expect(screen.getByRole('spinbutton', { name: 'Height' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Position along the wall')).not.toBeInTheDocument()
    fireEvent.click(within(screen.getByText('Doorways').parentElement).getByRole('button', { name: '+ Add' }))
    expect(screen.getAllByLabelText('Position along the wall')).toHaveLength(1)
  })

  it('names the wall each one is on, and shows the unit', () => {
    render(<Sidebar />)
    fireEvent.click(within(screen.getByText('Doorways').parentElement).getByRole('button', { name: '+ Add' }))
    const row = screen.getByRole('button', { name: 'Remove doorways' }).parentElement.parentElement
    expect(within(row).getByText('Bedroom door · Top')).toBeInTheDocument()
    expect(within(row).getByText('m')).toBeInTheDocument()
  })

  it('adds the kind of door or window chosen, at its usual size in the plan unit, and names it', () => {
    render(<Sidebar />)
    const doorways = within(screen.getByText('Doorways').parentElement)
    fireEvent.change(doorways.getByRole('combobox', { name: 'Kind of door to add' }), { target: { value: 'main' } })
    fireEvent.click(doorways.getByRole('button', { name: '+ Add' }))
    expect(getRoom(LIVING_ROOM_ID).doors.at(-1)).toMatchObject({ preset: 'main', width: 1 })
    expect(screen.getByText('Main door · Top')).toBeInTheDocument()

    const windows = within(screen.getByText('Windows').parentElement)
    fireEvent.change(windows.getByRole('combobox', { name: 'Kind of window to add' }), { target: { value: 'french' } })
    fireEvent.click(windows.getByRole('button', { name: '+ Add' }))
    expect(getRoom(LIVING_ROOM_ID).windows.at(-1)).toMatchObject({ preset: 'french', width: 1.5, height: 2.1, sill: 0 })
    expect(screen.getByText('French window · Top')).toBeInTheDocument()
  })

  it('writes each kind with its size, in the unit the plan is in', () => {
    useHouseStore.getState().setUnit('ft')
    render(<Sidebar />)
    const options = (name) => within(screen.getByRole('combobox', { name })).getAllByRole('option').map((o) => o.textContent)
    expect(options('Kind of door to add')).toEqual(['Main door · 3.5 ft', 'Bedroom door · 3 ft', 'Toilet door · 2.5 ft', 'Open doorway · 4 ft'])
    expect(options('Kind of window to add')).toEqual(['Window · 4 × 4 ft', 'Sliding window · 6 × 4 ft', 'French window · 5 × 7 ft'])
  })

  it('gives a window a sill height, which can be changed down to the floor', () => {
    render(<Sidebar />)
    fireEvent.click(within(screen.getByText('Windows').parentElement).getByRole('button', { name: '+ Add' }))
    const sill = screen.getByRole('spinbutton', { name: 'Sill height' })
    expect(sill.value).toBe('0.9')
    fireEvent.change(sill, { target: { value: '0' } })
    expect(getRoom(LIVING_ROOM_ID).windows[0].sill).toBe(0)
    fireEvent.change(sill, { target: { value: '-1' } })
    fireEvent.blur(sill)
    expect(getRoom(LIVING_ROOM_ID).windows[0].sill).toBe(0) // not below the floor
  })

  it('has no sill on a door', () => {
    render(<Sidebar />)
    fireEvent.click(within(screen.getByText('Doorways').parentElement).getByRole('button', { name: '+ Add' }))
    expect(screen.queryByRole('spinbutton', { name: 'Sill height' })).not.toBeInTheDocument()
  })

  it('shows doors and windows on an interior wall with a position slider each, and a flip checkbox for the door', () => {
    useHouseStore.getState().addInteriorWall(LIVING_ROOM_ID)
    const wall = getRoom(LIVING_ROOM_ID).interiorWalls.at(-1)
    useHouseStore.getState().addDoor(LIVING_ROOM_ID, wall.id)
    useHouseStore.getState().addWindow(LIVING_ROOM_ID, wall.id)
    render(<Sidebar />)
    expect(screen.getAllByLabelText('Position along the wall')).toHaveLength(2)
    expect(screen.getAllByLabelText('Opens the other way')).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Remove door' }))
    expect(getRoom(LIVING_ROOM_ID).interiorWalls.at(-1).doors).toHaveLength(0)
    expect(screen.getAllByLabelText('Position along the wall')).toHaveLength(1)
  })
})

describe('Stairs', () => {
  const addStairsTo = (roomName) => {
    render(<Sidebar />)
    fireEvent.click(screen.getByText(roomName))
    fireEvent.click(screen.getByRole('button', { name: '+ Add stairs' }))
  }
  const stairOf = (id) => getRoom(id).stairs[0]

  it('adds a straight stair, with a way to make it L-shaped', () => {
    addStairsTo('Living Room')
    expect(stairOf(LIVING_ROOM_ID)).toMatchObject({ direction: 'n' })
    expect(screen.getByLabelText('Stair shape')).toHaveValue('')
    expect(screen.getByText(/^Length \(/)).toBeInTheDocument()
  })

  it('switches to an L-shaped stair, with a landing and shorter flights, and back', () => {
    addStairsTo('Living Room')
    const straightLength = stairOf(LIVING_ROOM_ID).length

    fireEvent.change(screen.getByLabelText('Stair shape'), { target: { value: 'left' } })
    expect(stairOf(LIVING_ROOM_ID)).toMatchObject({ turn: 'left', length: straightLength / 2 })
    expect(screen.getByText(/^Each flight \(/)).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Stair shape'), { target: { value: 'right' } })
    expect(stairOf(LIVING_ROOM_ID).turn).toBe('right')

    fireEvent.change(screen.getByLabelText('Stair shape'), { target: { value: '' } })
    expect('turn' in stairOf(LIVING_ROOM_ID)).toBe(false)
    expect(stairOf(LIVING_ROOM_ID).length).toBe(straightLength)
  })

  it('offers U-shaped stairs too, with each flight about half the straight run', () => {
    addStairsTo('Living Room')
    const straightLength = stairOf(LIVING_ROOM_ID).length
    fireEvent.change(screen.getByLabelText('Stair shape'), { target: { value: 'u-left' } })
    expect(stairOf(LIVING_ROOM_ID)).toMatchObject({ turn: 'u-left', length: straightLength / 2 })
    expect(screen.getByText(/^Each flight \(/)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Stair shape'), { target: { value: 'u-right' } })
    expect(stairOf(LIVING_ROOM_ID).turn).toBe('u-right')
  })

  it('offers the L and the U with winder steps round the turn, each flight keeping its length when the shape changes between them', () => {
    addStairsTo('Living Room')
    const straightLength = stairOf(LIVING_ROOM_ID).length
    const options = within(screen.getByLabelText('Stair shape')).getAllByRole('option')
    expect(options.map((o) => o.textContent)).toEqual(
      expect.arrayContaining(['L-shaped with winders, turns left', 'L-shaped with winders, turns right', 'U-shaped with winders, turns left', 'U-shaped with winders, turns right'])
    )
    fireEvent.change(screen.getByLabelText('Stair shape'), { target: { value: 'winder-left' } })
    expect(stairOf(LIVING_ROOM_ID)).toMatchObject({ turn: 'winder-left', length: straightLength / 2 })
    expect(screen.getByText(/^Each flight \(/)).toBeInTheDocument() // a flight before the winders and a flight after them
    fireEvent.change(screen.getByLabelText('Stair shape'), { target: { value: 'left' } })
    expect(stairOf(LIVING_ROOM_ID)).toMatchObject({ turn: 'left', length: straightLength / 2 }) // swapping the landing for winders (and back) keeps the length
    fireEvent.change(screen.getByLabelText('Stair shape'), { target: { value: 'winder-right' } })
    expect(stairOf(LIVING_ROOM_ID)).toMatchObject({ turn: 'winder-right', length: straightLength / 2 })
    fireEvent.change(screen.getByLabelText('Stair shape'), { target: { value: 'half-winder-left' } })
    expect(stairOf(LIVING_ROOM_ID)).toMatchObject({ turn: 'half-winder-left', length: straightLength / 2 })
    fireEvent.change(screen.getByLabelText('Stair shape'), { target: { value: 'half-winder-right' } })
    expect(stairOf(LIVING_ROOM_ID).turn).toBe('half-winder-right')
    fireEvent.change(screen.getByLabelText('Stair shape'), { target: { value: '' } })
    expect('turn' in stairOf(LIVING_ROOM_ID)).toBe(false)
    expect(stairOf(LIVING_ROOM_ID).length).toBe(straightLength)
  })

  it('offers a spiral, which has a width but no flights to give a length to', () => {
    addStairsTo('Living Room')
    expect(screen.getByText(/^Length \(/)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Stair shape'), { target: { value: 'spiral-left' } })
    expect(stairOf(LIVING_ROOM_ID).turn).toBe('spiral-left')
    expect(screen.queryByText(/^Length \(/)).not.toBeInTheDocument()
    expect(screen.queryByText(/^Each flight \(/)).not.toBeInTheDocument()
    expect(screen.getByText(/^Width of each step \(/)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Stair shape'), { target: { value: '' } })
    expect('turn' in stairOf(LIVING_ROOM_ID)).toBe(false)
    expect(screen.getByText(/^Length \(/)).toBeInTheDocument()
  })

  it('offers every shape whatever the size of the room, since stairs may stand outside it', () => {
    useHouseStore.setState({ rooms: useHouseStore.getState().rooms.map((r) => (r.id === BEDROOM_ID ? { ...r, width: 2.2 } : r)) })
    addStairsTo('Bedroom')
    const shapes = within(screen.getByLabelText('Stair shape')).getAllByRole('option')
    expect(shapes.length).toBeGreaterThanOrEqual(11)
    shapes.forEach((option) => expect(option).not.toBeDisabled())
  })

  it('puts no explaining under the stairs: that is in the Help', () => {
    addStairsTo('Bedroom')
    expect(screen.queryByText(/outside the house/)).not.toBeInTheDocument()
    expect(screen.queryByText(/They stay with this room/)).not.toBeInTheDocument()
  })
})

describe('accessible names', () => {
  it('names the room fields, so each can be found by what it is', () => {
    render(<Sidebar />)
    fireEvent.click(screen.getByText('Living Room'))
    expect(screen.getByRole('textbox', { name: 'Room name' })).toHaveValue('Living Room')
    expect(screen.getByRole('combobox', { name: 'Floor finish' })).toBeInTheDocument()
    expect(screen.getByRole('spinbutton', { name: 'Room width' })).toBeInTheDocument()
    expect(screen.getByRole('spinbutton', { name: 'Room depth' })).toBeInTheDocument()
    expect(screen.getByRole('spinbutton', { name: 'Rotation in degrees' })).toBeInTheDocument()
  })

  it('names a doorway\'s width and position, and the wall to put the next one on', () => {
    render(<Sidebar />)
    fireEvent.click(screen.getByText('Living Room'))
    fireEvent.click(within(screen.getByText('Doorways').parentElement).getByRole('button', { name: '+ Add' }))
    expect(screen.getByRole('combobox', { name: 'Wall for the new doorways' })).toBeInTheDocument()
    expect(screen.getByRole('spinbutton', { name: 'Width' })).toBeInTheDocument()
    expect(screen.getByRole('slider', { name: 'Position along the wall' })).toBeInTheDocument()
  })

  it('makes the colour swatches real buttons, which a keyboard can reach and which say whether they are open', () => {
    render(<Sidebar />)
    fireEvent.click(screen.getByText('Living Room'))
    const swatch = screen.getByRole('button', { name: 'Wall colour: choose a colour' })
    expect(swatch).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(swatch)
    expect(screen.getByRole('button', { name: 'Wall colour: choose a colour' })).toHaveAttribute('aria-expanded', 'true')
  })
})


describe('the settings sheet on a portrait phone', () => {
  const originalMatchMedia = window.matchMedia
  const PHONE = '(max-width: 760px), (pointer: coarse) and (max-height: 500px)' // (what useIsMobile asks)

  beforeEach(() => {
    window.matchMedia = (query) => ({ matches: query === PHONE, media: query, addEventListener: () => {}, removeEventListener: () => {} })
  })
  afterEach(() => {
    window.matchMedia = originalMatchMedia
  })

  const openSheet = () => {
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: 'Open room properties' }))
  }

  it('opens from the gear button and folds away with its × button', () => {
    openSheet()
    expect(screen.getByText('Floors')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByText('Floors')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open room properties' })).toBeInTheDocument()
  })

  it('steps aside while walking through the house, where its ⚙ button would sit on the Run button', () => {
    render(<Sidebar />)
    expect(screen.getByRole('button', { name: 'Open room properties' })).toBeInTheDocument()
    act(() => useHouseStore.getState().setWalking(true))
    expect(screen.queryByRole('button', { name: 'Open room properties' })).not.toBeInTheDocument()
    act(() => useHouseStore.getState().setWalking(false))
    expect(screen.getByRole('button', { name: 'Open room properties' })).toBeInTheDocument()
  })

  it('folds away when its top bar is swiped down, but not for a small nudge or an upward swipe', () => {
    openSheet()
    const bar = screen.getByRole('button', { name: 'Close' }).parentElement
    fireEvent.pointerDown(bar, { clientY: 300 })
    fireEvent.pointerUp(bar, { clientY: 315 })
    expect(screen.getByText('Floors')).toBeInTheDocument()
    fireEvent.pointerDown(bar, { clientY: 300 })
    fireEvent.pointerUp(bar, { clientY: 200 })
    expect(screen.getByText('Floors')).toBeInTheDocument()
    fireEvent.pointerDown(bar, { clientY: 300 })
    fireEvent.pointerUp(bar, { clientY: 360 })
    expect(screen.queryByText('Floors')).not.toBeInTheDocument()
  })

  it('a swipe that was cancelled does not close it later on an unrelated release', () => {
    openSheet()
    const bar = screen.getByRole('button', { name: 'Close' }).parentElement
    fireEvent.pointerDown(bar, { clientY: 100 })
    fireEvent.pointerCancel(bar)
    fireEvent.pointerUp(bar, { clientY: 400 })
    expect(screen.getByText('Floors')).toBeInTheDocument()
  })
})

describe('furniture in the room list', () => {
  const addTable = () => {
    useHouseStore.getState().addFurniture(LIVING_ROOM_ID, { type: 'table', label: 'Coffee table', width: 1, depth: 0.6, height: 0.4, color: '#a86' })
  }

  it('each piece can be duplicated or removed', () => {
    addTable()
    render(<Sidebar />)
    fireEvent.click(screen.getByText('Living Room'))
    fireEvent.click(screen.getByRole('button', { name: 'Duplicate Coffee table' }))
    expect(getRoom(LIVING_ROOM_ID).furniture).toHaveLength(2)
    expect(screen.getAllByRole('button', { name: 'Remove Coffee table' })).toHaveLength(2)
    fireEvent.click(screen.getAllByRole('button', { name: 'Remove Coffee table' })[0])
    expect(getRoom(LIVING_ROOM_ID).furniture).toHaveLength(1)
  })

  it('a piece standing in front of a door says so, and stops saying so once it is moved', () => {
    useHouseStore.getState().addDoor(LIVING_ROOM_ID, 'top', 'main')
    addTable() // (centred in the room: the door is on the top wall, so move the table up against it)
    const table = getRoom(LIVING_ROOM_ID).furniture[0]
    useHouseStore.getState().updateFurniture(LIVING_ROOM_ID, table.id, { y: 0.1 })
    render(<Sidebar />)
    fireEvent.click(screen.getByText('Living Room'))
    expect(screen.getByText(/In the way of the Main door\./)).toBeInTheDocument()
    act(() => useHouseStore.getState().updateFurniture(LIVING_ROOM_ID, table.id, { y: 5 }))
    expect(screen.queryByText(/In the way of/)).not.toBeInTheDocument()
  })
})

describe('empty states', () => {
  it('says in a few words that the plan has no rooms, and the panel below does not tell you to click one', () => {
    useHouseStore.setState({ rooms: [] })
    render(<Sidebar />)
    expect(screen.getByRole('status')).toHaveTextContent('No rooms on the plan yet.')
    expect(screen.getByText('Nothing to edit yet')).toBeInTheDocument()
    expect(screen.queryByText(/Add a room first\./)).not.toBeInTheDocument()
    expect(screen.queryByText('Click a room to edit it')).not.toBeInTheDocument()
  })

  it('says "this floor" when the house has several and the one on show has no rooms, and goes away once a room is added', () => {
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: '+ Add a floor above' }))
    fireEvent.click(screen.getByRole('button', { name: 'Ground floor' }))
    act(() => { for (const room of useHouseStore.getState().rooms.filter((r) => (r.level ?? 0) === 0)) useHouseStore.getState().removeRoom(room.id) }) // (the upper floor keeps the house at two floors)
    expect(screen.getByRole('status')).toHaveTextContent('No rooms on this floor yet.')
    fireEvent.click(screen.getByRole('button', { name: '+ Add room' }))
    expect(screen.queryByText(/No rooms on this floor yet/)).not.toBeInTheDocument()
  })

  it('keeps just the short heading when there are rooms and none is picked, with no list of tips under it', () => {
    render(<Sidebar />)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.getByText('Click a room to edit it')).toBeInTheDocument()
    expect(screen.queryByText(/double-click the floor to drop in furniture/)).not.toBeInTheDocument()
  })

  it('puts no hint under the furniture, with or without a piece in the room', () => {
    useHouseStore.getState().selectRoom(LIVING_ROOM_ID)
    render(<Sidebar />)
    expect(screen.queryByText(/No furniture in this room yet/)).not.toBeInTheDocument()
    act(() => useHouseStore.getState().addFurniture(LIVING_ROOM_ID, { type: 'table', label: 'Coffee table', width: 1, depth: 0.6, height: 0.4, color: '#a86' }))
    expect(screen.getByRole('button', { name: 'Remove Coffee table' })).toBeInTheDocument()
    expect(screen.queryByText('Drag furniture in the 2D view to position it.')).not.toBeInTheDocument()
  })
})

describe('tooltips on the small icon buttons', () => {
  it('gives each piece of furniture a Duplicate and a Remove tooltip, and the colour swatches theirs', () => {
    useHouseStore.getState().addFurniture(LIVING_ROOM_ID, { type: 'table', label: 'Coffee table', width: 1, depth: 0.6, height: 0.4, color: '#a86' })
    render(<Sidebar />)
    fireEvent.click(screen.getByText('Living Room'))
    expect(screen.getByRole('button', { name: 'Duplicate Coffee table' })).toHaveAttribute('title', 'Duplicate')
    expect(screen.getByRole('button', { name: 'Remove Coffee table' })).toHaveAttribute('title', 'Remove')
    expect(screen.getByRole('button', { name: 'Wall colour: choose a colour' })).toHaveAttribute('title', 'Wall colour: choose a colour')
  })

  it('names the ⚙ button on a phone, and the × that folds the sheet away', () => {
    const originalMatchMedia = window.matchMedia
    window.matchMedia = (query) => ({ matches: query === '(max-width: 760px), (pointer: coarse) and (max-height: 500px)', media: query, addEventListener: () => {}, removeEventListener: () => {} })
    try {
      render(<Sidebar />)
      const gear = screen.getByRole('button', { name: 'Open room properties' })
      expect(gear).toHaveAttribute('title', 'Room options')
      fireEvent.click(gear)
      expect(screen.getByRole('button', { name: 'Close' })).toHaveAttribute('title', 'Close')
    } finally {
      window.matchMedia = originalMatchMedia
    }
  })

  it('names the × that takes an interior wall away', () => {
    useHouseStore.getState().selectRoom(LIVING_ROOM_ID)
    act(() => useHouseStore.getState().addInteriorWall(LIVING_ROOM_ID))
    render(<Sidebar />)
    expect(screen.getByRole('button', { name: 'Remove interior wall' })).toHaveAttribute('title', 'Remove interior wall')
  })
})
