// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { FurniturePositionFields, PositionInput, RoomPositionFields } from './PositionFields'
import { FurnitureSizeForm } from './PopupParts'
import useHouseStore from '../../store/useHouseStore'
import useGridStore from '../../store/useGridStore'
import { getColors } from '../../theme'
import { twoRoomState } from '../../test/fixtureRooms'

const color = getColors(false)
const initialState = useHouseStore.getState()
const store = () => useHouseStore.getState()
const style = { width: '100%' }

beforeEach(() => {
  useHouseStore.setState({ ...initialState, ...twoRoomState() }, true)
  store().loadRooms(store().rooms)
  useGridStore.setState({ on: false })
})

function field(props = {}) {
  const onCommit = vi.fn()
  const view = render(<PositionInput label="Left" valueMeters={3.048} unit="ft" min={-5000} max={5000} step={0.0254} bigStep={0.1524} onCommit={onCommit} style={style} {...props} />)
  return { onCommit, input: screen.getByLabelText('Left'), ...view }
}

describe('a position field', () => {
  it('shows the position in the plan’s unit', () => {
    expect(field().input).toHaveValue('10')
  })

  it('sets the position on Enter, and keeps the cursor in the field', () => {
    const { input, onCommit } = field()
    fireEvent.change(input, { target: { value: '12.5' } })
    expect(onCommit).not.toHaveBeenCalled() // (nothing moves while it is still being typed)
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onCommit).toHaveBeenCalledWith(3.81)
  })

  it('sets it on leaving the field too, which is what Tab does', () => {
    const { input, onCommit } = field()
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: '11' } })
    fireEvent.blur(input)
    expect(onCommit).toHaveBeenCalledWith(3.3528)
  })

  it('does nothing when the number is the same', () => {
    const { input, onCommit } = field()
    fireEvent.change(input, { target: { value: '10.0' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onCommit).not.toHaveBeenCalled()
  })

  it('takes a comma for the point and a minus sign', () => {
    const { input, onCommit } = field({ unit: 'm', valueMeters: 1 })
    fireEvent.change(input, { target: { value: '-2,5' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onCommit).toHaveBeenCalledWith(-2.5)
  })

  it('puts the old position back on Escape, without the plan behind taking the key', () => {
    const { input, onCommit } = field()
    const behind = vi.fn()
    window.addEventListener('keydown', behind)
    fireEvent.change(input, { target: { value: '99' } })
    fireEvent.keyDown(input, { key: 'Escape' })
    window.removeEventListener('keydown', behind)
    expect(input).toHaveValue('10')
    expect(onCommit).not.toHaveBeenCalled()
    expect(behind).not.toHaveBeenCalled()
  })

  it('marks something that is not a number, and puts the old one back when it is left', () => {
    const { input, onCommit } = field()
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'wide' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(input).toHaveAttribute('aria-invalid', 'true')
    fireEvent.blur(input)
    expect(input).toHaveValue('10')
    expect(onCommit).not.toHaveBeenCalled()
  })

  it('keeps to its range and shows what it kept', () => {
    const { input, onCommit } = field({ unit: 'm', valueMeters: 1, min: 0, max: 4 })
    fireEvent.change(input, { target: { value: '9' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onCommit).toHaveBeenCalledWith(4)
    expect(input).toHaveValue('4')
  })

  it('moves a small step with the arrow keys in the field, and a bigger one with Shift', () => {
    const { input, onCommit } = field({ unit: 'm', valueMeters: 1, step: 0.01, bigStep: 0.1 })
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(onCommit).toHaveBeenLastCalledWith(1.01)
    fireEvent.keyDown(input, { key: 'ArrowDown', shiftKey: true })
    expect(onCommit).toHaveBeenLastCalledWith(0.91) // (from the 1.01 the field shows now)
  })

  it('is switched off while disabled', () => {
    expect(field({ disabled: true }).input).toBeDisabled()
  })

  it('follows the position when it changes elsewhere (a nudge, a drag, undo)', () => {
    const { input, rerender, onCommit } = field()
    rerender(<PositionInput label="Left" valueMeters={3.0734} unit="ft" min={-5000} max={5000} step={0.0254} bigStep={0.1524} onCommit={onCommit} style={style} />)
    expect(input).toHaveValue('10.083')
  })
})

describe('the room’s position fields', () => {
  const show = (room) => render(<RoomPositionFields room={room} unit="m" color={color} fieldLabel={{}} inputStyle={style} />)

  it('move the room where it is typed, one coordinate at a time, and nothing else', () => {
    show(store().rooms[1])
    fireEvent.change(screen.getByLabelText('Room position from the left'), { target: { value: '15' } })
    fireEvent.keyDown(screen.getByLabelText('Room position from the left'), { key: 'Enter' })
    fireEvent.change(screen.getByLabelText('Room position from the top'), { target: { value: '2.5' } })
    fireEvent.keyDown(screen.getByLabelText('Room position from the top'), { key: 'Enter' })
    const room = store().rooms.find((r) => r.id === 2)
    expect([room.x, room.y]).toEqual([15, 2.5])
    expect([room.width, room.height]).toEqual([10, 10])
    expect(store().rooms.find((r) => r.id === 1).x).toBe(0)
  })

  it('say a locked room cannot be moved, and leave it where it is', () => {
    store().setRoomLocked(2, true)
    show(store().rooms[1])
    expect(screen.getByLabelText('Room position from the left')).toBeDisabled()
    expect(screen.getByText('Locked: unlock this room to move it.')).toBeInTheDocument()
  })
})

describe('the furniture’s position fields', () => {
  const sofa = { id: 's1', type: 'sofa', label: 'Sofa', x: 1, y: 2, width: 2, depth: 1, height: 0.8, rotation: 0 }
  const room = { id: 1, name: 'Living Room', x: 0, y: 0, width: 5, height: 4 }

  it('say how far the piece is from the walls, and keep what is typed inside the room', () => {
    const onChange = vi.fn()
    render(<FurniturePositionFields item={sofa} room={room} unit="m" color={color} fieldLabel={{}} inputStyle={style} onChange={onChange} />)
    expect(screen.getByLabelText('Distance from the left wall')).toHaveValue('1')
    expect(screen.getByLabelText('Distance from the top wall')).toHaveValue('2')
    fireEvent.change(screen.getByLabelText('Distance from the left wall'), { target: { value: '9' } })
    fireEvent.keyDown(screen.getByLabelText('Distance from the left wall'), { key: 'Enter' })
    expect(onChange).toHaveBeenCalledWith({ x: 3 }) // (a 2 m sofa in a 5 m room)
  })

  it('are in the size form once it knows the room, and not before', () => {
    const { unmount } = render(<FurnitureSizeForm item={sofa} room={room} unit="m" color={color} onChange={() => {}} onDelete={() => {}} />)
    expect(screen.getByLabelText('Distance from the left wall')).toBeInTheDocument()
    unmount()
    render(<FurnitureSizeForm item={sofa} unit="m" color={color} onChange={() => {}} onDelete={() => {}} />)
    expect(screen.queryByLabelText('Distance from the left wall')).not.toBeInTheDocument()
  })
})
