// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import WallFinishLibrary from './WallFinishLibrary'
import { PAINT_FINISHES } from '../../constants/paintFinishes'
import { getColors } from '../../theme'

const color = getColors(false)
const base = { walls: {}, doors: [], windows: [], pictures: [], interiorWalls: [], furniture: [], wallColors: {} }
const room = (id, name, extra = {}) => ({ ...base, id, name, x: 0, y: 0, width: 4, height: 3, wallColor: '#f5f0e6', floorColor: '#c8a882', ...extra })

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
})

function show(rooms, selected = rooms[0]) {
  const onApply = vi.fn()
  const onPaint = vi.fn()
  const onColour = vi.fn()
  render(<WallFinishLibrary room={selected} rooms={rooms} color={color} onApply={onApply} onPaint={onPaint} onColour={onColour} />)
  return { onApply, onPaint, onColour }
}
const open = () => fireEvent.click(screen.getByRole('button', { name: /^Wall finish/ }))
const chips = () => within(screen.getByRole('group', { name: /^Paint finishes for/ }))

describe('the paint finishes in the wall finish gallery', () => {
  it('list matt and every paint finish, one short name each, with no long note', () => {
    show([room(1, 'Hall')])
    open()
    const names = chips().getAllByRole('button').map((b) => b.textContent)
    expect(names).toEqual(['Matt', ...PAINT_FINISHES.map((f) => f.name)])
    expect(names.length).toBeGreaterThanOrEqual(6)
    expect(names.length).toBeLessThanOrEqual(9)
    names.forEach((name) => expect(name.length).toBeLessThan(15))
    const text = screen.getByRole('group', { name: /^Paint finishes for/ }).parentElement.textContent
    expect(text.replace(/\s+/g, ' ').length).toBeLessThan(100)
  })

  it('keep the wall finish tiles as they were, apart from the paint ones', () => {
    show([room(1, 'Hall')])
    open()
    const tiles = within(screen.getByRole('group', { name: /^Wall finishes for/ })).getAllByRole('button').map((b) => b.textContent)
    expect(tiles[0]).toBe('Plain paint')
    expect(tiles).toContain('Brick')
    expect(tiles).not.toContain('Glossy')
  })

  it('mark matt when nothing is on, and the finish a side has when it has one', () => {
    show([room(1, 'Hall', { wallPaint: 'gloss', outerPaint: 'sand' })])
    open()
    expect(chips().getByRole('button', { name: 'Glossy, inside' })).toHaveAttribute('aria-pressed', 'true')
    expect(chips().getByRole('button', { name: 'Matt, inside' })).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(screen.getByRole('button', { name: 'Outside' }))
    expect(chips().getByRole('button', { name: 'Sand, outside' })).toHaveAttribute('aria-pressed', 'true')
    expect(chips().getByRole('button', { name: 'Glossy, outside' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('mark matt for a room with none, and nothing for a side that has a wall finish instead', () => {
    const { unmount } = render(<WallFinishLibrary room={room(1, 'Hall')} rooms={[room(1, 'Hall')]} color={color} onApply={() => {}} onColour={() => {}} />)
    open()
    expect(chips().getByRole('button', { name: 'Matt, inside' })).toHaveAttribute('aria-pressed', 'true')
    unmount()
    show([room(1, 'Hall', { wallFinish: 'brick' })])
    open()
    chips().getAllByRole('button').forEach((b) => expect(b).toHaveAttribute('aria-pressed', 'false'))
  })

  it('put a finish on the inside of this room, and say where', () => {
    const { onPaint } = show([room(1, 'Hall'), room(2, 'Kitchen')])
    open()
    fireEvent.click(chips().getByRole('button', { name: 'Glossy, inside' }))
    expect(onPaint).toHaveBeenCalledWith([1], 'inside', 'gloss')
    expect(screen.getByText('Glossy paint put on the inside of the walls of Hall, in the 3D view.')).toBeInTheDocument()
  })

  it('put a finish on the outside when that side is chosen, and matt takes a finish away', () => {
    const { onPaint } = show([room(1, 'Hall', { outerPaint: 'peel' })])
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Outside' }))
    fireEvent.click(chips().getByRole('button', { name: 'Velvet, outside' }))
    expect(onPaint).toHaveBeenLastCalledWith([1], 'outside', 'velvet')
    fireEvent.click(chips().getByRole('button', { name: 'Matt, outside' }))
    expect(onPaint).toHaveBeenLastCalledWith([1], 'outside', null)
    expect(screen.getByText('Matt paint put on the outside of the walls of Hall, in the 3D view.')).toBeInTheDocument()
  })

  it('put it on the rooms of the floor or the house, as the wall finishes do', () => {
    const { onPaint } = show([room(1, 'Hall'), room(2, 'Kitchen'), room(3, 'Study')])
    open()
    fireEvent.change(screen.getByLabelText('Put it on'), { target: { value: 'house' } })
    fireEvent.click(chips().getByRole('button', { name: 'Satin, inside' }))
    expect(onPaint).toHaveBeenCalledWith([1, 2, 3], 'inside', 'satin')
    expect(screen.getByText('Satin paint put on the inside of the walls of 3 rooms, in the 3D view.')).toBeInTheDocument()
  })

  it('show in the folded button, with the wall finishes', () => {
    const { rerender } = render(<WallFinishLibrary room={room(1, 'Hall', { wallPaint: 'gloss' })} rooms={[room(1, 'Hall')]} color={color} onApply={() => {}} onColour={() => {}} />)
    expect(screen.getByRole('button', { name: 'Wall finish: Glossy inside' })).toBeInTheDocument()
    const same = room(1, 'Hall', { wallPaint: 'gloss', outerPaint: 'gloss' })
    rerender(<WallFinishLibrary room={same} rooms={[same]} color={color} onApply={() => {}} onColour={() => {}} />)
    expect(screen.getByRole('button', { name: 'Wall finish: Glossy' })).toBeInTheDocument()
    const mixed = room(1, 'Hall', { wallPaint: 'satin', outerFinish: 'brick' })
    rerender(<WallFinishLibrary room={mixed} rooms={[mixed]} color={color} onApply={() => {}} onColour={() => {}} />)
    expect(screen.getByRole('button', { name: 'Wall finish: Satin inside, Brick outside' })).toBeInTheDocument()
  })

  it('are reached by touch with a target of 44 pixels, like the rest of the gallery (it sits in the roomy panel)', () => {
    const { container } = render(<WallFinishLibrary room={room(1, 'Hall')} rooms={[room(1, 'Hall')]} color={color} onApply={() => {}} onColour={() => {}} />)
    expect(container.firstChild).toHaveAttribute('data-roomy')
  })
})
