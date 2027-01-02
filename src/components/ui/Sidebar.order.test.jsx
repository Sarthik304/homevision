// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import Sidebar from './Sidebar'
import useHouseStore from '../../store/useHouseStore'
import { twoRoomState } from '../../test/fixtureRooms'
import { openAllSections } from '../../test/openSections'

const initialState = useHouseStore.getState()

beforeEach(() => {
  localStorage.clear()
  openAllSections()
  useHouseStore.setState({ ...initialState, ...twoRoomState() }, true)
})

const part = (name) => screen.getByRole('button', { name })
const before = (a, b) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
const inside = (first, last, node) => before(first, node) && before(node, last)

describe('the order of the parts of the side panel', () => {
  it('goes Floors, Rooms, the room, Area, Furniture, Light and air, the room\'s own parts, the plan tools, then Vastu and the architect last', () => {
    useHouseStore.getState().selectRoom(1)
    render(<Sidebar />)
    const order = [
      part('Floors'), part('Rooms'), screen.getByText(/^Edit: /), part('Area'), part('Furniture'), part('Light and air'),
      part('Paint and textures'), part('Walls'), part('Flooring'), part('Doors and windows'), part('Stairs'), part('Beams and columns'), part('Size and position'),
      screen.getByRole('button', { name: 'Duplicate room' }),
      part('Plot'), part('Copy and flip'), part('Vastu (optional)'), part('For your architect'),
    ]
    order.slice(1).forEach((node, i) => expect(before(order[i], node), `part ${i + 1} comes before part ${i + 2}`).toBe(true))
  })

  it('keeps the same places when no room is picked: every heading is there, and the box that says to click a room is under Rooms', () => {
    render(<Sidebar />)
    const order = [part('Floors'), part('Rooms'), screen.getByText('Click a room to edit it'), part('Area'), part('Furniture'), part('Light and air'), part('Paint and textures'), part('Walls'), part('Flooring'), part('Doors and windows'), part('Stairs'), part('Beams and columns'), part('Size and position'), part('Plot'), part('Copy and flip'), part('Vastu (optional)'), part('For your architect')]
    order.slice(1).forEach((node, i) => expect(before(order[i], node), `part ${i + 1} comes before part ${i + 2}`).toBe(true))
    expect(screen.getByText('Click a room to add furniture')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add furniture' })).not.toBeInTheDocument()
  })

  it("has no Furniture part at the end of the room's own settings", () => {
    useHouseStore.getState().selectRoom(1)
    render(<Sidebar />)
    expect(screen.getAllByRole('button', { name: 'Furniture' })).toHaveLength(1)
    expect(before(part('Furniture'), part('Paint and textures'))).toBe(true) // (it is above the room's settings, not below them)
  })

  it('keeps the wall colours and textures together, everything else about walls together, and the floor apart', () => {
    useHouseStore.getState().selectRoom(1)
    render(<Sidebar />)
    const has = (from, to, node) => inside(part(from), part(to), node)
    // Paint and textures: the wall colour, the colour of each wall, the wall finish gallery (its paint finishes are in it, once it is opened)
    for (const word of ['Wall colour', 'Per-wall colour', 'Wall finish']) {
      expect(has('Paint and textures', 'Walls', screen.getAllByText(word, { exact: false })[0]), `${word} is with the paint`).toBe(true)
    }
    // Walls: thickness for the plan, taking a wall away, the partitions, the room's thickness, height and load-bearing
    const walls = [screen.getByText('Outer walls'), screen.getByText('Inner walls'), screen.getByText("This room's walls"), screen.getByRole('button', { name: '+ Add interior wall' }), screen.getByText('Interior walls'), screen.getAllByText('Wall thickness', { exact: false })[0], screen.getAllByText('Wall height', { exact: false })[0]]
    for (const node of walls) expect(has('Walls', 'Flooring', node)).toBe(true)
    // the plan-wide thickness comes first in Walls, then the room's own
    expect(before(screen.getByText('Inner walls'), screen.getByText("This room's walls"))).toBe(true)
    // no colour in Walls, no wall in Paint, nothing of the floor in either
    expect(has('Walls', 'Flooring', screen.getByText('Per-wall colour'))).toBe(false)
    expect(has('Paint and textures', 'Walls', screen.getByText('Outer walls'))).toBe(false)
    expect(has('Paint and textures', 'Flooring', screen.getByRole('combobox', { name: 'Floor finish' }))).toBe(false)
    // Flooring: the floor materials (tiles, wood…), the floor finish and the floor colour, and nothing about walls
    for (const node of [screen.getAllByText('Floor materials', { exact: false })[0], screen.getByRole('combobox', { name: 'Floor finish' }), screen.getAllByText('Floor colour', { exact: false })[0]]) {
      expect(has('Flooring', 'Doors and windows', node)).toBe(true)
    }
    expect(has('Flooring', 'Doors and windows', screen.getByText('Wall colour'))).toBe(false)
    expect(has('Flooring', 'Doors and windows', screen.getByText('Interior walls'))).toBe(false)
  })

  it('has a line above every part but the first, and above the room and its buttons, so the list reads as rows', () => {
    useHouseStore.getState().selectRoom(1)
    const { container } = render(<Sidebar />)
    const names = ['Rooms', 'Area', 'Furniture', 'Light and air', 'Paint and textures', 'Walls', 'Flooring', 'Doors and windows', 'Stairs', 'Beams and columns', 'Size and position', 'Plot', 'Copy and flip', 'Vastu (optional)', 'For your architect']
    for (const name of names) expect(part(name).parentElement.style.borderTop, `a line above ${name}`).toMatch(/^1px solid/)
    expect(part('Floors').parentElement.style.borderTop).toBe('') // (nothing above the first)
    expect(screen.getByText(/^Edit: /).parentElement.previousElementSibling.style.height).toBe('1px') // (the room)
    expect(screen.getByRole('button', { name: 'Duplicate room' }).parentElement.style.borderTop).toMatch(/^1px solid/)
    expect(container.querySelectorAll('[aria-expanded]').length).toBeGreaterThan(15)
  })
})
