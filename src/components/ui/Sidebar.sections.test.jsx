// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import Sidebar from './Sidebar'
import useHouseStore from '../../store/useHouseStore'
import { twoRoomState } from '../../test/fixtureRooms'
import { SECTIONS_KEY } from '../../utils/sectionState'

const initialState = useHouseStore.getState()
const originalMatchMedia = window.matchMedia
const PHONE = '(max-width: 760px), (pointer: coarse) and (max-height: 500px)'

beforeEach(() => {
  localStorage.clear()
  useHouseStore.setState({ ...initialState, ...twoRoomState() }, true)
  useHouseStore.getState().selectRoom(1)
})
afterEach(() => {
  window.matchMedia = originalMatchMedia
})

const SECTIONS = ['Colours and textures', 'Size and position', 'Walls of this room', 'Doors and windows', 'Structure', 'Stairs', 'Furniture']

describe("folding the room's settings in the side panel", () => {
  it('has a heading button for each part of the room editor, all open to begin with, and everything it held is still there', () => {
    render(<Sidebar />)
    for (const name of SECTIONS) expect(screen.getByRole('button', { name })).toHaveAttribute('aria-expanded', 'true')
    // by the same names the editor always had
    expect(screen.getByRole('textbox', { name: 'Room name' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Floor finish' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Wall colour: choose a colour' })).toBeInTheDocument()
    expect(screen.getByText('Doorways')).toBeInTheDocument()
    expect(screen.getByText('Windows')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '+ Add stairs' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add furniture' })).toHaveAttribute('aria-expanded', 'false') // (the furniture list is one button until it is opened)
    fireEvent.click(screen.getByRole('button', { name: 'Add furniture' }))
    expect(screen.getByRole('searchbox', { name: 'Search furniture' })).toBeInTheDocument()
  })

  it('folds a part away to its heading, keeps that for next time, and brings it back', () => {
    const first = render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: 'Doors and windows' }))
    expect(screen.queryByText('Doorways')).not.toBeInTheDocument()
    expect(screen.queryByText('Windows')).not.toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Room name' })).toBeInTheDocument() // (the name stays in reach)
    expect(screen.getByRole('button', { name: '+ Add stairs' })).toBeInTheDocument() // (the other parts are untouched)
    expect(JSON.parse(localStorage.getItem(SECTIONS_KEY))).toEqual({ openings: false })
    first.unmount()

    render(<Sidebar />)
    expect(screen.getByRole('button', { name: 'Doors and windows' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('Doorways')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Doors and windows' }))
    expect(screen.getByText('Doorways')).toBeInTheDocument()
  })

  it('opens the colours and the walls parts when a wall is picked on the plan, so its colour and its height can be seen', () => {
    localStorage.setItem(SECTIONS_KEY, JSON.stringify({ walls: false, colours: false }))
    render(<Sidebar />)
    expect(screen.getByRole('button', { name: 'Walls of this room' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByRole('button', { name: 'Colours and textures' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('Per-wall colour')).not.toBeInTheDocument()

    act(() => useHouseStore.getState().selectBoundaryWall('top'))

    expect(screen.getByRole('button', { name: 'Walls of this room' })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('button', { name: 'Colours and textures' })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('Per-wall colour')).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem(SECTIONS_KEY))).toEqual({ walls: false, colours: false }) // (what was chosen is still what is remembered)
  })

  it('opens the walls part when an interior wall is picked, as its card is in there now', () => {
    localStorage.setItem(SECTIONS_KEY, JSON.stringify({ walls: false }))
    act(() => useHouseStore.getState().addInteriorWall(1))
    render(<Sidebar />)
    act(() => useHouseStore.getState().selectInteriorWall(useHouseStore.getState().rooms.find((r) => r.id === 1).interiorWalls[0].id))
    expect(screen.getByRole('button', { name: 'Walls of this room' })).toHaveAttribute('aria-expanded', 'true')
  })

  it('gives the phone sheet a plain heading for every part, and no fold buttons', () => {
    window.matchMedia = (query) => ({ matches: query === PHONE, media: query, addEventListener: () => {}, removeEventListener: () => {} })
    render(<Sidebar />)
    for (const name of SECTIONS) expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
    for (const name of SECTIONS) expect(screen.getByText(name)).toBeInTheDocument() // (each part says what it holds)
    expect(screen.getByText('Doorways')).toBeInTheDocument()
  })
})
