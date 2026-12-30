// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import MaterialLibrary from './MaterialLibrary'
import { FLOOR_FINISHES } from '../../constants/materials'
import { getColors } from '../../theme'

const color = getColors(false)
const base = { walls: {}, doors: [], windows: [], pictures: [], interiorWalls: [], furniture: [], wallColors: {} }
const room = (id, name, extra = {}) => ({ ...base, id, name, x: 0, y: 0, width: 4, height: 3, floorColor: '#c8a882', ...extra })

beforeEach(() => {
  // (jsdom has no canvas to draw on: the pictures fall back to the colour alone)
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
})

function show(rooms, selected = rooms[0], props = {}) {
  const onApply = vi.fn()
  render(<MaterialLibrary room={selected} rooms={rooms} color={color} onApply={onApply} {...props} />)
  return { onApply }
}
const open = () => fireEvent.click(screen.getByRole('button', { name: /^Floor materials/ }))

describe('the floor materials', () => {
  it('stay folded until asked for, and say what is on the floor when it is one of them', () => {
    show([room(1, 'Hall')])
    expect(screen.queryByRole('group', { name: 'Wood floors' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Floor materials' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByRole('button', { name: 'Floor materials' })).toBeInTheDocument()
  })

  it('name the finish the floor already is', () => {
    const oak = FLOOR_FINISHES.find((f) => f.key === 'light-oak')
    show([room(1, 'Hall', { floorMaterial: 'wood', floorColor: oak.colour })])
    expect(screen.getByRole('button', { name: 'Floor materials: Light oak' })).toBeInTheDocument()
    open()
    expect(screen.getByRole('button', { name: 'Light oak, wood planks' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Walnut, wood planks' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('list wood shades, tiles, stone and carpet, each with its name, and say they are not a maker\'s range', () => {
    show([room(1, 'Hall')])
    open()
    ;[['Wood floors', 'Light oak, wood planks'], ['Tiles floors', 'White tiles, tiles'], ['Stone floors', 'White marble, marble'], ['Stone floors', 'Kota stone, kota stone'], ['Stone floors', 'Grey granite, granite'], ['Carpet floors', 'Beige carpet, carpet']].forEach(([group, name]) => {
      expect(within(screen.getByRole('group', { name: group })).getByRole('button', { name })).toBeInTheDocument()
    })
    expect(screen.getByText(/not a maker.s catalogue/)).toBeInTheDocument()
  })

  it('list the outdoor floors too (concrete, flagstone, gravel, lawn), each with its name and its usual colour', () => {
    const { onApply } = show([room(1, 'Patio')])
    open()
    const outdoor = within(screen.getByRole('group', { name: 'Outdoor floors' }))
    expect(outdoor.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Poured concrete, concrete', 'Natural flagstone, flagstone paving', 'Grey gravel, gravel', 'Green lawn, lawn'])
    fireEvent.click(outdoor.getByRole('button', { name: 'Green lawn, lawn' }))
    expect(onApply).toHaveBeenCalledWith([1], FLOOR_FINISHES.find((f) => f.key === 'green-lawn')) // (it sets the pattern and a green to go with it)
    expect(FLOOR_FINISHES.find((f) => f.key === 'green-lawn')).toMatchObject({ material: 'grass', colour: '#7ea653' })
  })

  it('put a finish on this room, and say where, with how to change it afterwards', () => {
    const { onApply } = show([room(1, 'Hall'), room(2, 'Kitchen')])
    open()
    fireEvent.click(screen.getByRole('button', { name: 'White marble, marble' }))
    expect(onApply).toHaveBeenCalledWith([1], FLOOR_FINISHES.find((f) => f.key === 'white-marble'))
    expect(screen.getByText(/White marble \(marble\) put on the floor of Hall\./)).toBeInTheDocument()
    expect(screen.getByText(/Floor finish and Floor colour below/)).toBeInTheDocument()
  })

  it('put a finish on every room of the floor, or of the house, when asked', () => {
    const rooms = [room(1, 'Hall'), room(2, 'Kitchen'), room(3, 'Bedroom', { level: 1 })]
    const { onApply } = show(rooms)
    open()
    expect(within(screen.getByRole('combobox', { name: 'Put it on' })).getAllByRole('option').map((o) => o.textContent)).toEqual(['Just this room', 'Every room on ground floor', 'Every room in the house'])
    fireEvent.change(screen.getByRole('combobox', { name: 'Put it on' }), { target: { value: 'floor' } })
    fireEvent.click(screen.getByRole('button', { name: 'Walnut, wood planks' }))
    expect(onApply).toHaveBeenLastCalledWith([1, 2], expect.objectContaining({ key: 'walnut' }))
    expect(screen.getByText(/put on the floor of 2 rooms/)).toBeInTheDocument()
    fireEvent.change(screen.getByRole('combobox', { name: 'Put it on' }), { target: { value: 'house' } })
    fireEvent.click(screen.getByRole('button', { name: 'Kota stone, kota stone' }))
    expect(onApply).toHaveBeenLastCalledWith([1, 2, 3], expect.objectContaining({ key: 'kota-stone' }))
  })

  it('offer only "this room" for a plan with one room, with nothing to choose between', () => {
    show([room(1, 'Hall')])
    open()
    expect(screen.queryByRole('combobox', { name: 'Put it on' })).toBeNull()
  })
})
