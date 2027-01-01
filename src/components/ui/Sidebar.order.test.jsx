// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import Sidebar from './Sidebar'
import useHouseStore from '../../store/useHouseStore'
import { twoRoomState } from '../../test/fixtureRooms'

const initialState = useHouseStore.getState()

beforeEach(() => {
  localStorage.clear()
  useHouseStore.setState({ ...initialState, ...twoRoomState() }, true)
})

// the parts of the top of the panel, as the words on them
const headings = () => ({
  area: screen.getByText('Area'),
  light: screen.getByText('Light and air'),
  copy: screen.getByRole('button', { name: 'Copy and flip' }),
  walls: screen.getByText('Outer walls'), // (the wall thickness card: its own words)
  plot: screen.getByText('Plot', { exact: true }),
  vastu: screen.getByText('Vastu (optional)'),
  architect: screen.getByText('For your architect'),
})
const before = (a, b) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)

describe('the order of the parts of the side panel', () => {
  it('puts the furniture after Area and before Light and air, the everyday tools after that, and Vastu and the architect last', () => {
    useHouseStore.getState().selectRoom(1)
    render(<Sidebar />)
    const h = headings()
    const furniture = screen.getByRole('button', { name: 'Furniture' })
    const order = [h.area, furniture, h.light, h.copy, h.walls, h.plot, h.vastu, h.architect]
    order.slice(1).forEach((part, i) => expect(before(order[i], part), `part ${i + 1} comes before part ${i + 2}`).toBe(true))
  })

  it('keeps the same place for the furniture when no room is picked, and says what to do', () => {
    render(<Sidebar />)
    const h = headings()
    const furniture = screen.getByText('Furniture')
    expect(before(h.area, furniture) && before(furniture, h.light)).toBe(true)
    expect(screen.getByText('Click a room to add furniture')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add furniture' })).not.toBeInTheDocument()
  })

  it("no longer has a Furniture part at the end of the room's own settings", () => {
    useHouseStore.getState().selectRoom(1)
    render(<Sidebar />)
    expect(screen.getAllByRole('button', { name: 'Furniture' })).toHaveLength(1)
    const stairs = screen.getByRole('button', { name: 'Stairs' })
    expect(before(screen.getByRole('button', { name: 'Furniture' }), stairs)).toBe(true) // (it is above the room's settings, not below them)
  })

  it('keeps the wall and floor colours and textures together, and everything else about walls together, each set apart', () => {
    useHouseStore.getState().selectRoom(1)
    render(<Sidebar />)
    const part = (name) => screen.getByRole('button', { name })
    const inside = (first, last, node) => before(first, node) && before(node, last)
    // colours and textures: between its own heading and the size part
    for (const word of ['Wall colour', 'Outside wall colour', 'Per-wall colour', 'Wall finish', 'Floor materials', 'Floor colour']) {
      const node = screen.getAllByText(word, { exact: false })[0]
      expect(inside(part('Colours and textures'), part('Size and position'), node), `${word} is with the colours`).toBe(true)
    }
    expect(inside(part('Colours and textures'), part('Size and position'), screen.getByRole('combobox', { name: 'Floor finish' }))).toBe(true)
    // the walls part: taking a wall away, the partitions, thickness, height and load-bearing, before the doors and windows
    const walls = [screen.getByRole('button', { name: '+ Add interior wall' }), screen.getByText('Interior walls'), screen.getAllByText('Wall thickness', { exact: false })[0], screen.getAllByText('Wall height', { exact: false })[0]]
    for (const node of walls) expect(inside(part('Walls of this room'), part('Doors and windows'), node)).toBe(true)
    // nothing about colour in the walls part
    expect(inside(part('Walls of this room'), part('Doors and windows'), screen.getByText('Per-wall colour'))).toBe(false)
  })

  it('has a line between every part of the room settings', () => {
    useHouseStore.getState().selectRoom(1)
    const { container } = render(<Sidebar />)
    const names = ['Colours and textures', 'Size and position', 'Walls of this room', 'Doors and windows', 'Structure', 'Stairs']
    for (const name of names) {
      const heading = screen.getByRole('button', { name })
      const section = heading.parentElement
      const line = section.previousElementSibling
      expect(line?.style.height, `a line above ${name}`).toBe('1px')
    }
    expect(container.querySelectorAll('[aria-expanded]').length).toBeGreaterThan(5)
  })
})
