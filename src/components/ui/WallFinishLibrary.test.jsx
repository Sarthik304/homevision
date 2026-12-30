// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import WallFinishLibrary from './WallFinishLibrary'
import { WALL_FINISHES } from '../../constants/wallFinishes'
import { getColors } from '../../theme'

const color = getColors(false)
const base = { walls: {}, doors: [], windows: [], pictures: [], interiorWalls: [], furniture: [], wallColors: {} }
const room = (id, name, extra = {}) => ({ ...base, id, name, x: 0, y: 0, width: 4, height: 3, wallColor: '#f5f0e6', floorColor: '#c8a882', ...extra })

beforeEach(() => {
  // (jsdom has no canvas to draw on: the pictures fall back to the colour alone)
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
})

function show(rooms, selected = rooms[0]) {
  const onApply = vi.fn()
  const onColour = vi.fn()
  render(<WallFinishLibrary room={selected} rooms={rooms} color={color} onApply={onApply} onColour={onColour} />)
  return { onApply, onColour }
}
const open = () => fireEvent.click(screen.getByRole('button', { name: /^Wall finish/ }))
const tiles = () => within(screen.getByRole('group', { name: /^Wall finishes for/ }))

describe('the wall finish gallery', () => {
  it('stays folded until asked for, and says what the walls have when they have a finish', () => {
    const { rerender } = render(<WallFinishLibrary room={room(1, 'Hall')} rooms={[room(1, 'Hall')]} color={color} onApply={() => {}} onColour={() => {}} />)
    expect(screen.queryByRole('group', { name: /^Wall finishes for/ })).toBeNull()
    expect(screen.getByRole('button', { name: 'Wall finish' })).toHaveAttribute('aria-expanded', 'false')
    const both = room(1, 'Hall', { wallFinish: 'brick', outerFinish: 'tiles' })
    rerender(<WallFinishLibrary room={both} rooms={[both]} color={color} onApply={() => {}} onColour={() => {}} />)
    expect(screen.getByRole('button', { name: 'Wall finish: Brick inside, Tiles (small) outside' })).toBeInTheDocument()
    const same = room(1, 'Hall', { wallFinish: 'stone', outerFinish: 'stone' })
    rerender(<WallFinishLibrary room={same} rooms={[same]} color={color} onApply={() => {}} onColour={() => {}} />)
    expect(screen.getByRole('button', { name: 'Wall finish: Stone cladding' })).toBeInTheDocument()
    const outer = room(1, 'Hall', { outerFinish: 'wood' })
    rerender(<WallFinishLibrary room={outer} rooms={[outer]} color={color} onApply={() => {}} onColour={() => {}} />)
    expect(screen.getByRole('button', { name: 'Wall finish: Wood panelling outside' })).toBeInTheDocument()
  })

  it('lists plain paint and every finish with its name, says they are drawn patterns and only in 3D', () => {
    show([room(1, 'Hall')])
    open()
    const names = within(screen.getByRole('group', { name: /^Wall finishes for/ })).getAllByRole('button').map((b) => b.textContent)
    expect(names).toEqual(['Plain paint', ...WALL_FINISHES.map((f) => f.name)])
    expect(screen.getByText(/drawn patterns, not photographs/)).toBeInTheDocument()
    expect(screen.getByText(/3D view only: the 2D plan keeps showing the wall colour/)).toBeInTheDocument()
  })

  it('marks the finish the chosen side has, and plain paint when it has none', () => {
    show([room(1, 'Hall', { wallFinish: 'brick' })])
    open()
    expect(tiles().getByRole('button', { name: 'Brick, inside' })).toHaveAttribute('aria-pressed', 'true')
    expect(tiles().getByRole('button', { name: 'Plain paint, inside' })).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(screen.getByRole('button', { name: 'Outside' }))
    expect(tiles().getByRole('button', { name: 'Brick, outside' })).toHaveAttribute('aria-pressed', 'false')
    expect(tiles().getByRole('button', { name: 'Plain paint, outside' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('puts a finish on the inside of this room, and says where and what tints it', () => {
    const { onApply } = show([room(1, 'Hall'), room(2, 'Kitchen')])
    open()
    fireEvent.click(tiles().getByRole('button', { name: 'Brick, inside' }))
    expect(onApply).toHaveBeenCalledWith([1], 'inside', 'brick')
    expect(screen.getByText(/Brick put on the inside of the walls of Hall, in the 3D view\./)).toBeInTheDocument()
    expect(screen.getByText(/It takes the wall colour/)).toBeInTheDocument()
  })

  it('puts a finish on the outside when that side is chosen, and takes it away with plain paint', () => {
    const { onApply } = show([room(1, 'Hall', { wallFinish: 'brick', outerFinish: 'stone' })])
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Outside' }))
    expect(screen.getByRole('button', { name: 'Outside' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(tiles().getByRole('button', { name: 'Tiles (small), outside' }))
    expect(onApply).toHaveBeenLastCalledWith([1], 'outside', 'tiles')
    expect(screen.getByText(/Tiles \(small\) put on the outside of the walls of Hall/)).toBeInTheDocument()
    fireEvent.click(tiles().getByRole('button', { name: 'Plain paint, outside' }))
    expect(onApply).toHaveBeenLastCalledWith([1], 'outside', null)
    expect(screen.getByText(/Plain paint put on the outside of the walls of Hall\./)).toBeInTheDocument()
  })

  it('puts a finish on every room of the floor, or of the house, when asked', () => {
    const rooms = [room(1, 'Hall'), room(2, 'Kitchen'), room(3, 'Bedroom', { level: 1 })]
    const { onApply } = show(rooms)
    open()
    expect(within(screen.getByRole('combobox', { name: 'Put it on' })).getAllByRole('option').map((o) => o.textContent)).toEqual(['Just this room', 'Every room on ground floor', 'Every room in the house'])
    fireEvent.change(screen.getByRole('combobox', { name: 'Put it on' }), { target: { value: 'floor' } })
    fireEvent.click(tiles().getByRole('button', { name: 'Wood panelling, inside' }))
    expect(onApply).toHaveBeenLastCalledWith([1, 2], 'inside', 'wood')
    expect(screen.getByText(/put on the inside of the walls of 2 rooms/)).toBeInTheDocument()
    fireEvent.change(screen.getByRole('combobox', { name: 'Put it on' }), { target: { value: 'house' } })
    fireEvent.click(tiles().getByRole('button', { name: 'Plaster texture, inside' }))
    expect(onApply).toHaveBeenLastCalledWith([1, 2, 3], 'inside', 'plaster')
  })

  it('offers only "this room" for a plan with one room, with nothing to choose between', () => {
    show([room(1, 'Hall')])
    open()
    expect(screen.queryByRole('combobox', { name: 'Put it on' })).toBeNull()
  })

  it('lists the four worn finishes, and offers each its usual colour (a plain name and a colour)', () => {
    const { onApply, onColour } = show([room(1, 'Hall')])
    open()
    ;[['Lap siding', 'Soft blue-grey', '#9fb2bf'], ['Weathered plaster', 'Old whitewash', '#e9e3d3'], ['Roughcast (stucco)', 'Warm cream', '#e7dcc3'], ['Bare concrete', 'Concrete grey', '#b9b9b5']].forEach(([name, colourName, hex]) => {
      fireEvent.click(tiles().getByRole('button', { name: `${name}, inside` }))
      expect(onApply).toHaveBeenLastCalledWith([1], 'inside', expect.any(String))
      fireEvent.click(screen.getByRole('button', { name: `Use ${colourName.toLowerCase()} as the wall colour too` }))
      expect(onColour).toHaveBeenLastCalledWith([1], 'wallColor', hex, { name: colourName })
    })
  })

  it('offers the finish\'s usual colour once, for the side it was put on, and only for a finish that has one', () => {
    const { onColour } = show([room(1, 'Hall'), room(2, 'Kitchen')])
    open()
    fireEvent.change(screen.getByRole('combobox', { name: 'Put it on' }), { target: { value: 'house' } })
    fireEvent.click(tiles().getByRole('button', { name: 'Brick, inside' }))
    fireEvent.click(screen.getByRole('button', { name: 'Use brick red as the wall colour too' }))
    expect(onColour).toHaveBeenCalledWith([1, 2], 'wallColor', '#c0664b', { name: 'Brick red' })
    expect(screen.queryByRole('button', { name: /^Use / })).toBeNull() // (the colour is on: nothing more to offer)
    fireEvent.click(screen.getByRole('button', { name: 'Outside' }))
    fireEvent.click(tiles().getByRole('button', { name: 'Stone cladding, outside' }))
    fireEvent.click(screen.getByRole('button', { name: 'Use sandstone as the outside wall colour too' }))
    expect(onColour).toHaveBeenLastCalledWith([1, 2], 'exteriorColor', '#cdb891', { name: 'Sandstone' })
    fireEvent.click(tiles().getByRole('button', { name: 'Plaster texture, outside' }))
    expect(screen.queryByRole('button', { name: /^Use / })).toBeNull()
    fireEvent.click(tiles().getByRole('button', { name: 'Plain paint, outside' }))
    expect(screen.queryByRole('button', { name: /^Use / })).toBeNull()
  })
})
