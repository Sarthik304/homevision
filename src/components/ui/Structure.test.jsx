// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { LoadBearingToggle, RoomLoadBearing, RoomStructure } from './Structure'
import useHouseStore from '../../store/useHouseStore'
import useColumnStore from '../../store/useColumnStore'
import { getColors } from '../../theme'
import { twoRoomState } from '../../test/fixtureRooms'
import { textInputStyle } from './uiStyles'

const color = getColors(false)
const initialState = useHouseStore.getState()
const store = () => useHouseStore.getState()
const getRoom = (id) => store().rooms.find((r) => r.id === id)

beforeEach(() => {
  useHouseStore.setState({ ...initialState, ...twoRoomState() }, true)
  store().loadRooms(store().rooms)
  useColumnStore.setState({ selectedColumnId: null })
})
afterEach(cleanup)

describe('the tick on one wall', () => {
  const show = (props = {}) => {
    const onChange = vi.fn()
    render(<LoadBearingToggle name="Top wall" marked={false} color={color} onChange={onChange} {...props} />)
    return { onChange }
  }

  it('says "Load-bearing — do not move" by the wall it is for, and that it is only a note', () => {
    show()
    const tick = screen.getByRole('checkbox', { name: 'Top wall: Load-bearing — do not move' })
    expect(tick).not.toBeChecked()
    expect(screen.getByText('Load-bearing — do not move')).toBeInTheDocument()
    const note = document.getElementById(tick.getAttribute('aria-describedby'))
    expect(note.textContent).toMatch(/only a note you make on the plan, not an engineering check/)
    expect(note.textContent).toMatch(/architect or structural engineer must confirm/)
  })

  it('tells what it does when ticked and unticked, and shows it ticked when the wall is marked', () => {
    const { onChange } = show()
    fireEvent.click(screen.getByRole('checkbox'))
    expect(onChange).toHaveBeenLastCalledWith(true)
    cleanup()
    const again = show({ marked: true })
    expect(screen.getByRole('checkbox')).toBeChecked()
    fireEvent.click(screen.getByRole('checkbox'))
    expect(again.onChange).toHaveBeenLastCalledWith(false)
  })

  it('has a shorter line in the narrow 3D popup, and room for a note about a neighbour', () => {
    show({ compact: true, note: 'This wall is shared with Bedroom, so it is marked there too.' })
    const note = document.getElementById(screen.getByRole('checkbox').getAttribute('aria-describedby'))
    expect(note.textContent).toMatch(/^Only a note you make, not an engineering check/)
    expect(note.textContent).toMatch(/shared with Bedroom/)
  })

  it('is made big enough to touch', () => {
    show()
    expect(document.querySelector('[data-load-bearing]').hasAttribute('data-roomy')).toBe(true)
  })
})

describe('the ticks of all the walls of a room', () => {
  const partnersOf = (room) => (key) => (room.id === 1 && key === 'right' ? [{ name: 'Bedroom' }] : [])
  const show = (room = getRoom(1), onChange = vi.fn()) => {
    render(<RoomLoadBearing room={room} color={color} onChange={onChange} partnersOf={partnersOf(room)} />)
    return { onChange }
  }

  it('has a tick for each wall that is there, named, and none for a wall that is switched off', () => {
    show({ ...getRoom(1), walls: { top: true, bottom: true, left: false, right: true } })
    expect(screen.getAllByRole('checkbox').map((box) => box.getAttribute('aria-label'))).toEqual([
      'Top wall: Load-bearing — do not move',
      'Bottom wall: Load-bearing — do not move',
      'Right wall: Load-bearing — do not move',
    ])
  })

  it('has the six walls of an L-shaped room', () => {
    show({ ...getRoom(1), shape: 'L', notchWidth: 3, notchHeight: 3, walls: { top: true, notchV: true, notchH: true, right: true, bottom: true, left: true } })
    expect(screen.getAllByRole('checkbox')).toHaveLength(6)
  })

  it('says which wall was ticked, and shows the wall that is marked ticked', () => {
    const marked = { ...getRoom(1), loadBearing: { bottom: true } }
    const { onChange } = show(marked)
    expect(screen.getByRole('checkbox', { name: /Bottom wall/ })).toBeChecked()
    fireEvent.click(screen.getByRole('checkbox', { name: /Top wall/ }))
    expect(onChange).toHaveBeenCalledWith('top', true)
    fireEvent.click(screen.getByRole('checkbox', { name: /Bottom wall/ }))
    expect(onChange).toHaveBeenLastCalledWith('bottom', false)
  })

  it('says that a marked wall a neighbour shares is marked there too', () => {
    show({ ...getRoom(1), loadBearing: { right: true } })
    expect(screen.getByText(/Right wall: This wall is shared with Bedroom, so it is marked there too\./)).toBeInTheDocument()
  })

  it('has nothing when the room has no walls', () => {
    const { container } = render(<RoomLoadBearing room={{ ...getRoom(1), walls: { top: false, bottom: false, left: false, right: false } }} color={color} onChange={() => {}} partnersOf={() => []} />)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('the Structure part of the room editor', () => {
  const show = (id = 1, unit = 'm') => {
    const room = getRoom(id)
    return render(<RoomStructure room={room} unit={unit} color={color} fieldLabel={{}} inputStyle={textInputStyle(color)} secondaryButton={{}} />)
  }
  // (the component reads the room it is given, so it is drawn again with the room as the store has it now)
  const refresh = (view, unit = 'm') => view.rerender(<RoomStructure room={getRoom(1)} unit={unit} color={color} fieldLabel={{}} inputStyle={textInputStyle(color)} secondaryButton={{}} />)

  it('says what a column is, and has an Add a column button and no columns yet', () => {
    show()
    expect(screen.getByRole('button', { name: '+ Add a column' })).toBeEnabled()
    expect(screen.getByText(/A column is a post that holds up the floor above/)).toBeInTheDocument()
    expect(screen.queryByText(/Column 1/)).not.toBeInTheDocument()
    expect(screen.getByText(/No wall in this room is marked load-bearing/)).toBeInTheDocument()
  })

  it('adds a column at a free spot, picks it, and says so', () => {
    const view = show()
    fireEvent.click(screen.getByRole('button', { name: '+ Add a column' }))
    refresh(view)
    expect(getRoom(1).columns).toHaveLength(1)
    expect(useColumnStore.getState().selectedColumnId).toBe(getRoom(1).columns[0].id)
    expect(screen.getByRole('button', { name: /Column 1, 30 cm square, picked/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText(/Column 1 added and picked/)).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Column 1: usual sizes' })).toBeInTheDocument()
  })

  it('offers the usual sizes in the plan unit, the one chosen pressed, and changes the size from a button', () => {
    const view = show()
    fireEvent.click(screen.getByRole('button', { name: '+ Add a column' }))
    refresh(view)
    const sizes = within(screen.getByRole('group', { name: 'Column 1: usual sizes' }))
    expect(sizes.getAllByRole('button').map((b) => [b.textContent, b.getAttribute('aria-pressed')])).toEqual([['23 cm', 'false'], ['30 cm', 'true'], ['45 cm', 'false']])
    fireEvent.click(sizes.getByRole('button', { name: '45 cm' }))
    expect(getRoom(1).columns[0].size).toBe(0.45)
    refresh(view)
    expect(screen.getByRole('button', { name: /Column 1, 45 cm square/ })).toBeInTheDocument()
  })

  it('writes the sizes in inches for a plan shown in feet', () => {
    const view = show(1, 'ft')
    fireEvent.click(screen.getByRole('button', { name: '+ Add a column' }))
    refresh(view, 'ft')
    expect(within(screen.getByRole('group', { name: 'Column 1: usual sizes' })).getAllByRole('button').map((b) => b.textContent)).toEqual(['9 in', '12 in', '18 in'])
  })

  it('sets an exact size, and makes the column round', () => {
    const view = show()
    fireEvent.click(screen.getByRole('button', { name: '+ Add a column' }))
    refresh(view)
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Column 1: exact size in m' }), { target: { value: '0.4' } })
    expect(getRoom(1).columns[0].size).toBe(0.4)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Column 1: round' }))
    expect(getRoom(1).columns[0].round).toBe(true)
  })

  it('types where it stands, from the left and top walls, in the plan unit, kept inside the room', () => {
    const view = show()
    fireEvent.click(screen.getByRole('button', { name: '+ Add a column' }))
    refresh(view)
    const left = screen.getByRole('textbox', { name: 'Column 1: distance from the left wall' })
    fireEvent.focus(left)
    fireEvent.change(left, { target: { value: '2.5' } })
    fireEvent.keyDown(left, { key: 'Enter' })
    expect(getRoom(1).columns[0].x).toBe(2.5)
    const top = screen.getByRole('textbox', { name: 'Column 1: distance from the top wall' })
    fireEvent.focus(top)
    fireEvent.change(top, { target: { value: '99' } })
    fireEvent.keyDown(top, { key: 'Enter' })
    expect(getRoom(1).columns[0].y).toBe(9.85)
  })

  it('copies a column and deletes one, saying what it did', () => {
    const view = show()
    fireEvent.click(screen.getByRole('button', { name: '+ Add a column' }))
    refresh(view)
    fireEvent.click(screen.getByRole('button', { name: 'Copy Column 1' }))
    refresh(view)
    expect(getRoom(1).columns).toHaveLength(2)
    expect(screen.getByText('Column 1 copied.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Delete Column 2' }))
    refresh(view)
    expect(getRoom(1).columns).toHaveLength(1)
    expect(screen.getByText('Column 2 deleted.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Delete Column 1' }))
    refresh(view)
    expect('columns' in getRoom(1)).toBe(false)
    expect(useColumnStore.getState().selectedColumnId).toBeNull()
  })

  it('picks one column at a time, and puts the other away to a single line', () => {
    const view = show()
    fireEvent.click(screen.getByRole('button', { name: '+ Add a column' }))
    fireEvent.click(screen.getByRole('button', { name: '+ Add a column' }))
    refresh(view)
    expect(screen.getAllByRole('group', { name: /usual sizes/ })).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: /Column 1, 30 cm square: pick it/ }))
    expect(screen.getByRole('group', { name: 'Column 1: usual sizes' })).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Column 2: usual sizes' })).not.toBeInTheDocument()
  })

  it('lists the walls marked load-bearing with the plain note', () => {
    act(() => store().setWallLoadBearing(1, 'top', true))
    show()
    expect(screen.getByText(/Marked load-bearing in this room: Top wall\./)).toBeInTheDocument()
    expect(screen.getByText(/not an engineering check/, { exact: false })).toBeInTheDocument()
  })

  it('is made big enough to touch', () => {
    show()
    expect(document.querySelector('[data-room-structure] button[data-roomy]')).not.toBeNull()
  })
})
