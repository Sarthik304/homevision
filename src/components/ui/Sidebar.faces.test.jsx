// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import Sidebar from './Sidebar'
import useHouseStore from '../../store/useHouseStore'
import { twoRoomState } from '../../test/fixtureRooms'
import { openAllSections } from '../../test/openSections'

const initialState = useHouseStore.getState()
const store = () => useHouseStore.getState()
const getRoom = (id) => store().rooms.find((r) => r.id === id)
// types a colour into the picker's hex box and confirms it (it is taken when Enter is pressed)
const typeColour = (value) => {
  const box = screen.getByRole('textbox', { name: 'Colour as a hex code' })
  fireEvent.change(box, { target: { value } })
  fireEvent.keyDown(box, { key: 'Enter' })
}

beforeEach(() => {
  localStorage.clear()
  openAllSections()
  useHouseStore.setState({ ...initialState, ...twoRoomState() }, true)
  store().selectRoom(1)
})

describe('painting a wall in the side panel', () => {
  it("paints a room's wall in one colour, with no choice of side and no outside colour", () => {
    render(<Sidebar />)
    expect(screen.queryByText('Outside wall colour')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Colour of the top wall' }))
    expect(screen.queryByRole('radio', { name: 'Inside' })).not.toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: 'Outside' })).not.toBeInTheDocument()

    typeColour('#ff0000')
    expect(getRoom(1).wallColors.top).toBe('#ff0000')
    expect(getRoom(1).outsideColors).toBeUndefined()
    expect(getRoom(1).exteriorColor).toBeUndefined()

    typeColour('#00ff00')
    expect(getRoom(1).wallColors.top).toBe('#00ff00')
  })

  it('paints one side of a wall inside the room, named by where it looks on the plan, and leaves the other', () => {
    act(() => store().addInteriorWall(1))
    const wall = () => getRoom(1).interiorWalls.at(-1)
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: 'Wall colour' }))
    expect(screen.getByRole('radio', { name: 'Bottom' })).toBeInTheDocument() // (a wall that runs across: its two sides are the top and the bottom)

    fireEvent.click(screen.getByRole('radio', { name: 'Top' }))
    typeColour('#ff0000')
    const painted = wall()
    expect(painted.frontColor ?? painted.backColor).toBe('#ff0000')
    expect([painted.frontColor, painted.backColor].filter(Boolean)).toHaveLength(1) // (one side only: the other is still the room's colour)
  })
})
