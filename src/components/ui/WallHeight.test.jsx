// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { RoomWallHeights, WallHeightControl } from './WallHeight'
import { getColors } from '../../theme'
import { twoRoomState } from '../../test/fixtureRooms'

const color = getColors(false)

describe('the height of one wall', () => {
  const show = (props = {}) => {
    const onChange = vi.fn()
    render(<WallHeightControl name="Top wall" meters={3} unit="m" color={color} onChange={onChange} {...props} />)
    return { onChange }
  }
  const usual = () => within(screen.getByRole('group', { name: 'Top wall: usual heights' }))

  it('says a wall is full height until it is lowered, and then says how high it is', () => {
    const { unmount } = render(<WallHeightControl name="Top wall" meters={3} unit="m" color={color} onChange={() => {}} />)
    expect(screen.getByText('3.0m · full height')).toBeInTheDocument()
    unmount()
    show({ meters: 1.2 })
    expect(screen.getByText('1.2m · lowered')).toBeInTheDocument()
  })

  it('offers full, half and low walls in the plan unit, the one that is now chosen pressed', () => {
    show({ meters: 1.2 })
    expect(usual().getAllByRole('button').map((b) => [b.textContent, b.getAttribute('aria-pressed')])).toEqual([
      ['Full height', 'false'],
      ['Half wall · 1.2 m', 'true'],
      ['Low wall · 0.9 m', 'false'],
    ])
  })

  it('sets the height from a button and says what happened, for a screen reader too', () => {
    const { onChange } = show()
    fireEvent.click(usual().getByRole('button', { name: /Half wall/ }))
    expect(onChange).toHaveBeenCalledWith(1.2)
    expect(screen.getByText('Top wall is now 1.2m.')).toBeInTheDocument()
    expect(screen.getByText('Top wall is now 1.2m.').closest('[aria-live]')).not.toBeNull()
  })

  it('says it is already so when the chosen height is the one it has', () => {
    show({ meters: 0.9 })
    fireEvent.click(usual().getByRole('button', { name: /Low wall/ }))
    expect(screen.getByText('Top wall is already 0.9m.')).toBeInTheDocument()
  })

  it('sets an exact height, and puts a wall back to full height', () => {
    const { onChange } = show({ meters: 1.2 })
    const field = screen.getByRole('spinbutton', { name: 'Top wall: exact height in m' })
    fireEvent.change(field, { target: { value: '1.5' } })
    expect(onChange).toHaveBeenLastCalledWith(1.5)
    fireEvent.click(usual().getByRole('button', { name: 'Full height' }))
    expect(onChange).toHaveBeenLastCalledWith(3)
  })

  it('uses the short names, with the sizes on the buttons, in the narrow 3D popup', () => {
    show({ compact: true })
    expect(usual().getAllByRole('button').map((b) => [b.textContent, b.getAttribute('title')])).toEqual([
      ['Full', 'Full height'],
      ['Half', 'Half wall · 1.2 m'],
      ['Low', 'Low wall · 0.9 m'],
    ])
  })

  it('shows its note under the buttons', () => {
    show({ meters: 1.2, note: 'A door or window here reaches above the top of the wall, so it stops there in the 3D view.' })
    expect(screen.getByText(/reaches above the top of the wall/)).toBeInTheDocument()
  })
})

describe('the Walls card: which wall', () => {
  const room = () => twoRoomState().rooms[0]
  const show = (props = {}) => {
    const spies = { onPick: vi.fn(), onSet: vi.fn() }
    const { rooms } = twoRoomState()
    render(<RoomWallHeights room={rooms[0]} unit="m" color={color} selectedKey={null} partnersOf={() => []} {...spies} {...props} />)
    return spies
  }

  it('asks for a wall first, with the way to pick one, and lists the walls the room has', () => {
    show()
    const choice = screen.getByRole('combobox')
    expect(choice).toHaveValue('')
    expect(within(choice).getAllByRole('option').map((o) => o.textContent)).toEqual(['Choose a wall…', 'Top wall', 'Bottom wall', 'Left wall', 'Right wall'])
    expect(screen.getByText(/or click one in the plan or the 3D view/)).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: /usual heights/ })).toBeNull()
  })

  it('picks the wall in the plan too, so it is tinted there and in 3D', () => {
    const { onPick } = show()
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'right' } })
    expect(onPick).toHaveBeenCalledWith('right')
  })

  it('follows the wall picked in the plan, and sets its height', () => {
    const { onSet } = show({ selectedKey: 'left' })
    expect(screen.getByRole('combobox')).toHaveValue('left')
    fireEvent.click(within(screen.getByRole('group', { name: 'Left wall: usual heights' })).getByRole('button', { name: /Half wall/ }))
    expect(onSet).toHaveBeenCalledWith('left', 1.2)
  })

  it('tells which walls are lower, and says when a neighbour shares the wall', () => {
    const lowered = { ...room(), wallHeights: { top: 1.2 } }
    show({ room: lowered, selectedKey: 'right', partnersOf: () => [{ name: 'Bedroom' }] })
    expect(screen.getByText('Lowered in this room: Top wall 1.2m.')).toBeInTheDocument()
    expect(screen.getByText(/shared with Bedroom, so its height is set there too/)).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Top wall · 1.2m' })).toBeInTheDocument()
  })

  it('leaves out a wall that is switched off, and explains when there are none', () => {
    const open = { ...room(), walls: { top: true, bottom: false, left: false, right: false } }
    show({ room: open })
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Choose a wall…', 'Top wall'])
    const none = { ...room(), walls: { top: false, bottom: false, left: false, right: false } }
    const { container } = render(<RoomWallHeights room={none} unit="m" color={color} selectedKey={null} partnersOf={() => []} onPick={() => {}} onSet={() => {}} />)
    expect(container).toHaveTextContent('This room has no walls yet. Switch a side on above')
  })
})
