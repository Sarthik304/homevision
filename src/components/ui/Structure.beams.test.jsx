// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { RoomStructure } from './Structure'
import useHouseStore from '../../store/useHouseStore'
import useColumnStore from '../../store/useColumnStore'
import { getColors } from '../../theme'
import { twoRoomState } from '../../test/fixtureRooms'
import { MAX_BEAMS } from '../../utils/structure'
import { textInputStyle } from './uiStyles'

const color = getColors(false)
const initialState = useHouseStore.getState()
const store = () => useHouseStore.getState()
const getRoom = (id) => store().rooms.find((r) => r.id === id)

beforeEach(() => {
  useHouseStore.setState({ ...initialState, ...twoRoomState() }, true)
  store().loadRooms(store().rooms)
  useColumnStore.setState({ selectedColumnId: null, selectedBeamId: null })
})
afterEach(cleanup)

describe('beams in the Structure part of the room editor', () => {
  const props = (unit) => ({ unit, color, fieldLabel: {}, inputStyle: textInputStyle(color), secondaryButton: {} })
  const show = (unit = 'm') => render(<RoomStructure room={getRoom(1)} {...props(unit)} />)
  // (the component reads the room it is given, so it is drawn again with the room as the store has it now)
  const refresh = (view, unit = 'm') => view.rerender(<RoomStructure room={getRoom(1)} {...props(unit)} />)
  const type = (name, value) => {
    const field = screen.getByRole('textbox', { name })
    fireEvent.focus(field)
    fireEvent.change(field, { target: { value } })
    fireEvent.keyDown(field, { key: 'Enter' })
  }

  it('says what a beam is, and has an Add a beam button and no beams yet', () => {
    show()
    expect(screen.getByRole('button', { name: '+ Add a beam' })).toBeEnabled()
    expect(screen.getByText(/A beam is a bar under the ceiling between two points in the room/)).toBeInTheDocument()
    expect(screen.queryByText(/Beam 1/)).not.toBeInTheDocument()
  })

  it('adds a beam across the room, picks it, and says so', () => {
    const view = show()
    fireEvent.click(screen.getByRole('button', { name: '+ Add a beam' }))
    refresh(view)
    expect(getRoom(1).beams).toHaveLength(1)
    expect(useColumnStore.getState().selectedBeamId).toBe(getRoom(1).beams[0].id)
    expect(screen.getByRole('button', { name: /Beam 1, 23 × 30 cm, 12\.0m long, picked/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText(/Beam 1 added across the room and picked/)).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Beam 1: usual sizes' })).toBeInTheDocument()
  })

  it('offers the usual sections in the plan unit, the one chosen pressed, and changes the section from a button', () => {
    const view = show()
    fireEvent.click(screen.getByRole('button', { name: '+ Add a beam' }))
    refresh(view)
    const sizes = within(screen.getByRole('group', { name: 'Beam 1: usual sizes' }))
    expect(sizes.getAllByRole('button').map((b) => [b.textContent, b.getAttribute('aria-pressed')])).toEqual([['23 × 30 cm', 'true'], ['23 × 45 cm', 'false'], ['30 × 60 cm', 'false']])
    fireEvent.click(sizes.getByRole('button', { name: '23 × 45 cm' }))
    expect(getRoom(1).beams[0]).toMatchObject({ width: 0.23, depth: 0.45 })
    refresh(view)
    expect(screen.getByRole('button', { name: /Beam 1, 23 × 45 cm/ })).toBeInTheDocument()
  })

  it('writes the sections in inches for a plan shown in feet', () => {
    const view = show('ft')
    fireEvent.click(screen.getByRole('button', { name: '+ Add a beam' }))
    refresh(view, 'ft')
    expect(within(screen.getByRole('group', { name: 'Beam 1: usual sizes' })).getAllByRole('button').map((b) => b.textContent)).toEqual(['9 × 12 in', '9 × 18 in', '12 × 24 in'])
  })

  it('sets an exact width and depth', () => {
    const view = show()
    fireEvent.click(screen.getByRole('button', { name: '+ Add a beam' }))
    refresh(view)
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Beam 1: exact width in m' }), { target: { value: '0.3' } })
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Beam 1: exact depth in m' }), { target: { value: '0.5' } })
    expect(getRoom(1).beams[0]).toMatchObject({ width: 0.3, depth: 0.5 })
  })

  it('types where it starts and where it ends, from the left and top walls, in the plan unit, kept inside the room', () => {
    const view = show()
    fireEvent.click(screen.getByRole('button', { name: '+ Add a beam' }))
    refresh(view)
    type('Beam 1: start, distance from the left wall', '2.5')
    expect(getRoom(1).beams[0].x1).toBe(2.5)
    type('Beam 1: start, distance from the top wall', '3')
    type('Beam 1: end, distance from the left wall', '9')
    type('Beam 1: end, distance from the top wall', '99')
    expect(getRoom(1).beams[0]).toMatchObject({ x1: 2.5, y1: 3, x2: 9, y2: 10 })
  })

  it('types the place in feet for a plan shown in feet', () => {
    const view = show('ft')
    fireEvent.click(screen.getByRole('button', { name: '+ Add a beam' }))
    refresh(view, 'ft')
    type('Beam 1: start, distance from the left wall', '10')
    expect(getRoom(1).beams[0].x1).toBeCloseTo(3.048, 6)
  })

  it('says why, and leaves the beam as it was, when an end is put where it would leave the beam too short', () => {
    const view = show()
    fireEvent.click(screen.getByRole('button', { name: '+ Add a beam' }))
    refresh(view)
    const before = getRoom(1).beams[0]
    type('Beam 1: end, distance from the left wall', '0.1')
    refresh(view)
    expect(getRoom(1).beams[0]).toBe(before)
    expect(screen.getByText('A beam has to be at least 0.3m long. Move its other end first.')).toBeInTheDocument()
  })

  it('copies a beam and deletes one, saying what it did, and lets go of the pick', () => {
    const view = show()
    fireEvent.click(screen.getByRole('button', { name: '+ Add a beam' }))
    refresh(view)
    fireEvent.click(screen.getByRole('button', { name: 'Copy Beam 1' }))
    refresh(view)
    expect(getRoom(1).beams).toHaveLength(2)
    expect(screen.getByText('Beam 1 copied.')).toBeInTheDocument()
    expect(useColumnStore.getState().selectedBeamId).toBe(getRoom(1).beams[1].id)
    fireEvent.click(screen.getByRole('button', { name: 'Delete Beam 2' }))
    refresh(view)
    expect(getRoom(1).beams).toHaveLength(1)
    expect(screen.getByText('Beam 2 deleted.')).toBeInTheDocument()
    expect(useColumnStore.getState().selectedBeamId).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Delete Beam 1' }))
    refresh(view)
    expect('beams' in getRoom(1)).toBe(false)
  })

  it('picks one beam at a time, and puts the other away to a single line', () => {
    const view = show()
    fireEvent.click(screen.getByRole('button', { name: '+ Add a beam' }))
    fireEvent.click(screen.getByRole('button', { name: '+ Add a beam' }))
    refresh(view)
    expect(screen.getAllByRole('group', { name: /Beam \d: usual sizes/ })).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: /Beam 1, 23 × 30 cm, 12\.0m long: pick it/ }))
    expect(screen.getByRole('group', { name: 'Beam 1: usual sizes' })).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Beam 2: usual sizes' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Beam 1, 23 × 30 cm, 12\.0m long, picked/ })) // (picking it again puts it away)
    expect(screen.queryByRole('group', { name: 'Beam 1: usual sizes' })).not.toBeInTheDocument()
  })

  it('picks a beam or a column, not both', () => {
    const view = show()
    fireEvent.click(screen.getByRole('button', { name: '+ Add a column' }))
    fireEvent.click(screen.getByRole('button', { name: '+ Add a beam' }))
    refresh(view)
    expect(screen.getByRole('group', { name: 'Beam 1: usual sizes' })).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Column 1: usual sizes' })).not.toBeInTheDocument()
  })

  it('stops at the most a room can hold, and says so', () => {
    const view = show()
    for (let i = 0; i < MAX_BEAMS; i++) fireEvent.click(screen.getByRole('button', { name: '+ Add a beam' }))
    refresh(view)
    expect(getRoom(1).beams).toHaveLength(MAX_BEAMS)
    expect(screen.getByRole('button', { name: '+ Add a beam' })).toBeDisabled()
    expect(screen.getByText(`This room has ${MAX_BEAMS} beams, the most one room can hold.`)).toBeInTheDocument()
  })

  it('keeps the plain note that it is only a note, naming beams, and makes the button big enough to touch', () => {
    show()
    expect(screen.getByText(/architect or structural engineer must confirm which walls, columns and beams hold the building up/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '+ Add a beam' })).toHaveAttribute('data-roomy')
  })
})
