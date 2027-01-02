// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import Sidebar from './Sidebar'
import useHouseStore from '../../store/useHouseStore'
import { twoRoomState } from '../../test/fixtureRooms'
import { PANEL_PART_IDS } from '../../test/openSections'
import { QUERY } from '../../constants/breakpoints'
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

// the parts of the panel, top to bottom, with the id each keeps its open or closed choice under
const PARTS = [
  ['floors', 'Floors'],
  ['rooms', 'Rooms'],
  ['area', 'Area'],
  ['furniture', 'Furniture'],
  ['light-air', 'Light and air'],
  ['paint', 'Paint and textures'],
  ['walls', 'Walls'],
  ['flooring', 'Flooring'],
  ['openings', 'Doors and windows'],
  ['stairs', 'Stairs'],
  ['structure', 'Beams and columns'],
  ['size', 'Size and position'],
  ['plot', 'Plot'],
  ['copy-flip', 'Copy and flip'],
  ['vastu', 'Vastu (optional)'],
  ['architect', 'For your architect'],
]
const OPEN_TO_BEGIN_WITH = ['Floors', 'Rooms']
const part = (name) => screen.getByRole('button', { name })

describe('the side panel as one folding list', () => {
  it('has a heading button for every part, and only Floors and Rooms start open', () => {
    render(<Sidebar />)
    expect(PARTS.map(([id]) => id)).toEqual(PANEL_PART_IDS)
    for (const [, name] of PARTS) {
      expect(part(name).tagName).toBe('BUTTON')
      expect(part(name), name).toHaveAttribute('aria-expanded', OPEN_TO_BEGIN_WITH.includes(name) ? 'true' : 'false')
    }
    // what is open is there, what is folded is only a heading
    expect(screen.getByRole('button', { name: '+ Add a floor above' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '+ Add room' })).toBeInTheDocument()
    expect(screen.queryByText('Carpet')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add furniture' })).not.toBeInTheDocument()
    expect(screen.queryByText('Wall colour')).not.toBeInTheDocument()
    expect(screen.queryByText('Outer walls')).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Floor finish' })).not.toBeInTheDocument()
    expect(screen.queryByText('Doorways')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '+ Add stairs' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '+ Add a column' })).not.toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'Room width' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Show Vastu checks' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Write the brief' })).not.toBeInTheDocument()
    // the room's name, lock and join stay in reach: they are not a part
    expect(screen.getByRole('textbox', { name: 'Room name' })).toBeInTheDocument()
  })

  it('opens the whole part on a click, with what it held, and folds it again', () => {
    render(<Sidebar />)
    fireEvent.click(part('Doors and windows'))
    expect(part('Doors and windows')).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('Doorways')).toBeInTheDocument()
    expect(screen.getByText('Windows')).toBeInTheDocument()

    fireEvent.click(part('Furniture'))
    expect(screen.getByRole('button', { name: 'Add furniture' })).toHaveAttribute('aria-expanded', 'false') // (the furniture list is one button until it is opened)
    fireEvent.click(screen.getByRole('button', { name: 'Add furniture' }))
    expect(screen.getByRole('searchbox', { name: 'Search furniture' })).toBeInTheDocument()

    fireEvent.click(part('Stairs'))
    expect(screen.getByRole('button', { name: '+ Add stairs' })).toBeInTheDocument()

    fireEvent.click(part('Doors and windows'))
    expect(screen.queryByText('Doorways')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '+ Add stairs' })).toBeInTheDocument() // (the other parts are untouched)
  })

  it('folds Floors and Rooms too, and opens the rest of the lists on a click', () => {
    render(<Sidebar />)
    fireEvent.click(part('Rooms'))
    expect(screen.queryByRole('button', { name: '+ Add room' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Bedroom' })).not.toBeInTheDocument()
    fireEvent.click(part('Floors'))
    expect(screen.queryByRole('button', { name: '+ Add a floor above' })).not.toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem(SECTIONS_KEY))).toEqual({ rooms: false, floors: false })
    fireEvent.click(part('Rooms'))
    expect(screen.getByRole('button', { name: 'Bedroom' })).toBeInTheDocument()
  })

  it('keeps a part opened or folded for next time, and only that part', () => {
    const first = render(<Sidebar />)
    fireEvent.click(part('Walls'))
    fireEvent.click(part('Rooms'))
    expect(JSON.parse(localStorage.getItem(SECTIONS_KEY))).toEqual({ walls: true, rooms: false })
    first.unmount()

    render(<Sidebar />)
    expect(part('Walls')).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('Outer walls')).toBeInTheDocument()
    expect(part('Rooms')).toHaveAttribute('aria-expanded', 'false')
    expect(part('Flooring')).toHaveAttribute('aria-expanded', 'false')
  })

  it('does not take up what was chosen for the old Colours and textures part', () => {
    localStorage.setItem(SECTIONS_KEY, JSON.stringify({ colours: true }))
    render(<Sidebar />)
    expect(part('Paint and textures')).toHaveAttribute('aria-expanded', 'false')
    expect(part('Flooring')).toHaveAttribute('aria-expanded', 'false')
  })

  it('still lists every heading with no room picked, each opening to one short line, and Walls to the plan-wide thickness', () => {
    act(() => useHouseStore.getState().selectRoom(null))
    render(<Sidebar />)
    expect(screen.getByText('Click a room to edit it')).toBeInTheDocument()
    for (const [, name] of PARTS) expect(part(name)).toBeInTheDocument()

    for (const name of ['Paint and textures', 'Flooring', 'Doors and windows', 'Stairs', 'Beams and columns', 'Size and position']) {
      fireEvent.click(part(name))
      expect(part(name)).toHaveAttribute('aria-expanded', 'true')
    }
    expect(screen.getAllByText('Click a room to use this')).toHaveLength(6)
    expect(screen.queryByRole('combobox', { name: 'Floor finish' })).not.toBeInTheDocument()

    fireEvent.click(part('Furniture'))
    expect(screen.getByText('Click a room to add furniture')).toBeInTheDocument()

    fireEvent.click(part('Walls'))
    expect(screen.getByText('Outer walls')).toBeInTheDocument()
    expect(screen.getByText('Inner walls')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '+ Add interior wall' })).not.toBeInTheDocument()
    expect(screen.getAllByText('Click a room to use this')).toHaveLength(6) // (Walls has no such line: its thickness is for the whole plan)
  })

  it('opens Paint and textures and Walls when a wall is picked on the plan, so its colour and its height can be seen', () => {
    render(<Sidebar />)
    expect(part('Walls')).toHaveAttribute('aria-expanded', 'false')
    expect(part('Paint and textures')).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('Per-wall colour')).not.toBeInTheDocument()

    act(() => useHouseStore.getState().selectBoundaryWall('top'))

    expect(part('Walls')).toHaveAttribute('aria-expanded', 'true')
    expect(part('Paint and textures')).toHaveAttribute('aria-expanded', 'true')
    expect(part('Flooring')).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByText('Per-wall colour')).toBeInTheDocument()
    expect(localStorage.getItem(SECTIONS_KEY)).toBeNull() // (nothing was chosen by hand, so nothing is remembered)
  })

  it('opens Walls when an interior wall is picked, as its card is in there', () => {
    act(() => useHouseStore.getState().addInteriorWall(1))
    render(<Sidebar />)
    expect(part('Walls')).toHaveAttribute('aria-expanded', 'false')
    act(() => useHouseStore.getState().selectInteriorWall(useHouseStore.getState().rooms.find((r) => r.id === 1).interiorWalls[0].id))
    expect(part('Walls')).toHaveAttribute('aria-expanded', 'true')
    expect(part('Paint and textures')).toHaveAttribute('aria-expanded', 'false')
  })

  it('folds on a phone too: the same headings, the same starting points, a click opens each', () => {
    window.matchMedia = (query) => ({ matches: query === PHONE, media: query, addEventListener: () => {}, removeEventListener: () => {} })
    render(<Sidebar />)
    for (const [, name] of PARTS) expect(part(name), name).toHaveAttribute('aria-expanded', OPEN_TO_BEGIN_WITH.includes(name) ? 'true' : 'false')
    expect(screen.queryByText('Doorways')).not.toBeInTheDocument()
    fireEvent.click(part('Doors and windows'))
    expect(screen.getByText('Doorways')).toBeInTheDocument()
  })

  it('on a very wide screen, puts the plan parts in one column and the room parts in the other', () => {
    window.matchMedia = (query) => ({ matches: query === QUERY.panelTwoColumns || query === QUERY.panelWide, media: query, addEventListener: () => {}, removeEventListener: () => {} })
    render(<Sidebar />)
    const column = (name) => part(name).closest('[role="complementary"] > div')
    const left = column('Floors')
    const right = column('Furniture')
    expect(left).not.toBe(right)
    for (const name of ['Floors', 'Rooms', 'Area', 'Light and air', 'Plot', 'Copy and flip', 'Vastu (optional)', 'For your architect']) expect(column(name), name).toBe(left)
    for (const name of ['Furniture', 'Paint and textures', 'Walls', 'Flooring', 'Doors and windows', 'Stairs', 'Beams and columns', 'Size and position']) expect(column(name), name).toBe(right)
    expect(right).toContainElement(screen.getByText(/^Edit: /))
    expect(right).toContainElement(screen.getByRole('button', { name: 'Duplicate room' }))
  })
})
