// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import WallThickness, { RoomWallThickness } from './WallThickness'
import { getColors } from '../../theme'
import { INITIAL_ROOMS } from '../../constants/initialLayout'
import { withPlanThickness } from '../../utils/wallThickness'

const color = getColors(false)
const sectionHeader = { fontSize: 11 }
const show = (props = {}) => {
  const onChange = vi.fn()
  render(<WallThickness rooms={INITIAL_ROOMS} unit="ft" color={color} sectionHeader={sectionHeader} onChange={onChange} {...props} />)
  return { onChange }
}
const group = (name) => screen.getByRole('group', { name: `${name}: usual sizes` })
const field = (name, unit) => screen.getByRole('textbox', { name: `${name}: exact thickness in ${unit}` })

describe('the Walls card', () => {
  it('has nothing to say about a plan with no rooms', () => {
    const { container } = render(<WallThickness rooms={[]} unit="ft" color={color} sectionHeader={sectionHeader} onChange={() => {}} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('says how thick the outer and the inner walls are now, in inches and centimetres', () => {
    show()
    expect(screen.getByText('Outer walls')).toBeInTheDocument()
    expect(screen.getByText('Inner walls')).toBeInTheDocument()
    expect(screen.getAllByText('9 in · 23 cm')).toHaveLength(2) // (the sample home: 9 in everywhere it is not told otherwise)
  })

  it('offers the usual sizes in inches on a plan in feet, and in centimetres on a plan in metres, the current one chosen', () => {
    const { unmount } = render(<WallThickness rooms={INITIAL_ROOMS} unit="ft" color={color} sectionHeader={sectionHeader} onChange={() => {}} />)
    const buttons = within(group('Outer walls')).getAllByRole('button')
    expect(buttons.map((b) => b.textContent)).toEqual(['4.5 in', '6 in', '9 in', '12 in'])
    expect(buttons.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'true', 'false'])
    unmount()
    show({ unit: 'm' })
    expect(within(group('Inner walls')).getAllByRole('button').map((b) => b.textContent)).toEqual(['10 cm', '11.5 cm', '20 cm', '23 cm'])
  })

  it('sets the outer walls from a size button, and says so', () => {
    const { onChange } = show()
    fireEvent.click(within(group('Outer walls')).getByRole('button', { name: '12 in' }))
    expect(onChange).toHaveBeenCalledWith({ outer: 0.3048 })
    expect(screen.getByText('Outer walls are now 12 in.')).toBeInTheDocument()
  })

  it('sets the inner walls from a size button', () => {
    const { onChange } = show()
    fireEvent.click(within(group('Inner walls')).getByRole('button', { name: '4.5 in' }))
    expect(onChange).toHaveBeenCalledWith({ inner: 0.1143 })
  })

  it('takes an exact thickness typed in the unit of the plan, when Enter is pressed', () => {
    const { onChange } = show()
    fireEvent.change(field('Outer walls', 'feet'), { target: { value: '0.5' } })
    expect(onChange).not.toHaveBeenCalled() // (nothing is changed while it is being typed)
    fireEvent.keyDown(field('Outer walls', 'feet'), { key: 'Enter' })
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange.mock.calls[0][0].outer).toBeCloseTo(0.1524, 6)
    expect(screen.getByText('Outer walls are now 6 in.')).toBeInTheDocument()
  })

  it('takes it when the field is left, and when Set is pressed', () => {
    const { onChange } = show({ unit: 'm' })
    fireEvent.change(field('Inner walls', 'metres'), { target: { value: '0,15' } })
    fireEvent.blur(field('Inner walls', 'metres'))
    expect(onChange).toHaveBeenLastCalledWith({ inner: 0.15 })
    fireEvent.change(field('Outer walls', 'metres'), { target: { value: '0.2' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Set' })[0])
    expect(onChange).toHaveBeenLastCalledWith({ outer: 0.2 })
  })

  it('keeps a thickness to what a wall can be, and says what that is', () => {
    const { onChange } = show({ unit: 'm' })
    fireEvent.change(field('Outer walls', 'metres'), { target: { value: '2' } })
    fireEvent.keyDown(field('Outer walls', 'metres'), { key: 'Enter' })
    expect(onChange).toHaveBeenLastCalledWith({ outer: 0.6 })
    expect(screen.getByText(/Walls can be 5 cm to 60 cm thick, so outer walls are now 60 cm/)).toBeInTheDocument()
  })

  it('answers a thickness that is not a number in plain words, and changes nothing', () => {
    const { onChange } = show()
    fireEvent.change(field('Inner walls', 'feet'), { target: { value: 'wide' } })
    fireEvent.keyDown(field('Inner walls', 'feet'), { key: 'Enter' })
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByText(/Type a number, like 0.75\. Walls can be 2 in to 23.6 in thick\./)).toBeInTheDocument()
    expect(field('Inner walls', 'feet')).toHaveValue('0.755') // (back to what it was)
  })

  it('says "Mixed" where the walls differ, with no size chosen and nothing typed in', () => {
    show({ rooms: withPlanThickness(INITIAL_ROOMS, { inner: 0.1 }).map((r, i) => (i === 0 ? { ...r, wallThickness: 0.4 } : r)) })
    expect(screen.getByText('Mixed')).toBeInTheDocument()
    expect(within(group('Outer walls')).getAllByRole('button').every((b) => b.getAttribute('aria-pressed') === 'false')).toBe(true)
    expect(field('Outer walls', 'feet')).toHaveValue('')
  })

  it('shows what is typed in the unit of the plan', () => {
    show({ unit: 'in' })
    expect(field('Outer walls', 'inches')).toHaveValue('9.06')
  })

  it('puts no explaining under the two thicknesses: that is in the Help', () => {
    show()
    expect(screen.queryByText(/every room on every floor/)).not.toBeInTheDocument()
    expect(screen.queryByText(/The walls that face outdoors/)).not.toBeInTheDocument()
  })
})

describe('one room`s walls', () => {
  const room = { ...INITIAL_ROOMS[0], name: 'Living Room' }

  it('sets all of the room`s walls', () => {
    const onChange = vi.fn()
    render(<RoomWallThickness room={room} unit="ft" color={color} onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: '12 in' }))
    expect(onChange).toHaveBeenCalledWith(0.3048)
    expect(screen.getByText('This room’s walls are now 12 in.'.replace('’', "'"))).toBeInTheDocument()
  })

  it('says when its outside and shared walls differ', () => {
    render(<RoomWallThickness room={{ ...room, wallThickness: 0.3048, innerWallThickness: 0.1143 }} unit="ft" color={color} onChange={() => {}} />)
    expect(screen.getByText('Mixed')).toBeInTheDocument()
    expect(screen.getByText(/Now 12 in outside and 4.5 in where it shares a wall/)).toBeInTheDocument()
  })

  it('bare, for the top of the side panel\'s Walls part: the two pickers without the heading of their own', () => {
    show({ bare: true })
    expect(screen.queryByText('Walls')).not.toBeInTheDocument()
    expect(screen.getByText('Outer walls')).toBeInTheDocument()
    expect(screen.getByText('Inner walls')).toBeInTheDocument()
  })
})
