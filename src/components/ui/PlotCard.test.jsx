// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import PlotCard from './PlotCard'
import useToastStore from '../../store/useToastStore'
import useHouseStore from '../../store/useHouseStore'
import { getColors } from '../../theme'
import { INITIAL_ROOMS } from '../../constants/initialLayout'

const color = getColors(false)
const header = { fontSize: 11 }
const room = (extra) => ({ id: 1, name: 'Hall', x: 0, y: 0, width: 4, height: 3, shape: 'rect', ...extra })
const PLOT = { x: -1, y: -1, width: 8, height: 7 }
const show = (props = {}) => {
  const onChange = vi.fn()
  const view = render(<PlotCard rooms={[room()]} plot={null} unit="m" color={color} sectionHeader={header} onChange={onChange} {...props} />)
  return { onChange, ...view }
}
const typeInto = (label, value) => {
  const field = screen.getByLabelText(label)
  fireEvent.focus(field)
  fireEvent.change(field, { target: { value } })
  return field
}

beforeEach(() => {
  useToastStore.setState({ toast: null })
  useHouseStore.setState({ viewCenter: { x: 5, y: 6 } })
})

describe('the Plot card with no plot', () => {
  it('offers to add one, with no explaining and no form in the way until it is asked for', () => {
    show()
    expect(screen.getByText('Plot')).toBeInTheDocument()
    expect(screen.queryByText(/Mark the land your house stands on/)).not.toBeInTheDocument() // (said in the Help)
    expect(screen.queryByLabelText(/Plot width/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add a plot' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('opens a form with a size already suggested round the house, and can be cancelled', () => {
    show()
    fireEvent.click(screen.getByRole('button', { name: 'Add a plot' }))
    expect(screen.getByLabelText('Plot width in metres')).toHaveValue(6) // 4 m of house, 1 m clear each side, whole metres
    expect(screen.getByLabelText('Plot depth in metres')).toHaveValue(5)
    expect(screen.queryByText(/the house in the middle/)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByLabelText('Plot width in metres')).not.toBeInTheDocument()
  })

  it('adds the suggested plot with the house in the middle of it, and says so', () => {
    const { onChange } = show()
    fireEvent.click(screen.getByRole('button', { name: 'Add a plot' }))
    fireEvent.click(screen.getByRole('button', { name: 'Add the plot' }))
    expect(onChange).toHaveBeenCalledWith({ x: -1, y: -1, width: 6, height: 5 })
    expect(useToastStore.getState().toast.message).toBe('Plot added: 6 × 5 m, with your house in the middle of it.')
    expect(screen.getByRole('button', { name: 'Add a plot' })).toBeInTheDocument() // (the form is put away)
  })

  it('adds the size that was typed, in the unit of the plan, round the house', () => {
    const { onChange } = show({ unit: 'ft' })
    fireEvent.click(screen.getByRole('button', { name: 'Add a plot' }))
    typeInto('Plot width in feet', '30')
    typeInto('Plot depth in feet', '40')
    fireEvent.click(screen.getByRole('button', { name: 'Add the plot' }))
    const [made] = onChange.mock.calls[0]
    expect(made.width).toBeCloseTo(9.144, 3)
    expect(made.height).toBeCloseTo(12.192, 3)
    expect(made.x + made.width / 2).toBeCloseTo(2, 3) // the middle of the house, 4 m wide
    expect(made.y + made.height / 2).toBeCloseTo(1.5, 3)
    expect(useToastStore.getState().toast.message).toBe('Plot added: 30 × 40 ft, with your house in the middle of it.')
  })

  it('keeps a size that cannot be a plot to what a plot can be', () => {
    const { onChange } = show()
    fireEvent.click(screen.getByRole('button', { name: 'Add a plot' }))
    typeInto('Plot width in metres', '0')
    fireEvent.click(screen.getByRole('button', { name: 'Add the plot' }))
    expect(onChange.mock.calls[0][0].width).toBe(1)
  })

  it('puts the plot in the middle of the view when there is no house yet', () => {
    const { onChange } = show({ rooms: [] })
    fireEvent.click(screen.getByRole('button', { name: 'Add a plot' }))
    expect(screen.queryByText('It goes in the middle of the view.')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Add the plot' }))
    const [made] = onChange.mock.calls[0]
    expect(made.x + made.width / 2).toBeCloseTo(5, 3)
    expect(made.y + made.height / 2).toBeCloseTo(6, 3)
    expect(useToastStore.getState().toast.message).toBe('Plot added: 9 × 12 m.')
  })

  it('has buttons and fields on a touch screen that are big enough (the card is marked for the 44 px rule)', () => {
    const { container } = show()
    expect(container.firstChild).toHaveAttribute('data-roomy')
  })

  it('suits the sample home: it suggests a plot round all of it', () => {
    show({ rooms: INITIAL_ROOMS, unit: 'ft' })
    fireEvent.click(screen.getByRole('button', { name: 'Add a plot' }))
    expect(Number(screen.getByLabelText('Plot width in feet').value)).toBeGreaterThan(30)
  })
})

describe('the Plot card with a plot', () => {
  it('says its size and area, and shows its fields in the unit of the plan', () => {
    show({ plot: PLOT, unit: 'ft' })
    expect(screen.getByText(/26\.2 × 23 ft, 603 sq ft/)).toBeInTheDocument()
    expect(screen.getByLabelText('Plot width in feet')).toHaveValue(26.25)
    expect(screen.getByLabelText('Plot depth in feet')).toHaveValue(22.97)
  })

  it('resizes the plot from the typed width and depth, keeping its top-left corner', () => {
    const { onChange } = show({ plot: PLOT })
    typeInto('Plot width in metres', '10')
    expect(onChange).toHaveBeenLastCalledWith({ x: -1, y: -1, width: 10, height: 7 })
    typeInto('Plot depth in metres', '12.5')
    expect(onChange).toHaveBeenLastCalledWith({ x: -1, y: -1, width: 8, height: 12.5 })
  })

  it('never lets the sides go below the smallest a plot can be', () => {
    const { onChange } = show({ plot: PLOT })
    typeInto('Plot width in metres', '0')
    expect(onChange).toHaveBeenLastCalledWith({ x: -1, y: -1, width: 1, height: 7 })
  })

  it('says how far the house is from each side, and moves the plot when the left or top space is typed', () => {
    const { onChange } = show({ plot: PLOT })
    expect(screen.getByLabelText('Space to the left of the house in metres')).toHaveValue(1)
    expect(screen.getByLabelText('Space above the house in metres')).toHaveValue(1)
    expect(screen.getByText('To the right: 3 m. Below: 3 m.')).toBeInTheDocument()
    typeInto('Space to the left of the house in metres', '2.5')
    expect(onChange).toHaveBeenLastCalledWith({ ...PLOT, x: -2.5 })
    typeInto('Space above the house in metres', '0')
    expect(onChange).toHaveBeenLastCalledWith({ ...PLOT, y: 0 })
  })

  it('says in words, not as a minus, when the house goes past the right or bottom edge', () => {
    show({ plot: { x: -1, y: -1, width: 3, height: 7 } }) // the 4 x 3 m room runs 2 m past the right edge
    expect(screen.getByText('To the right: none, the house is 2 m over the edge. Below: 3 m.')).toBeInTheDocument()
  })

  it('does not say "over the edge" for a house that only just touches it', () => {
    show({ plot: { x: -1, y: -1, width: 5, height: 4 } }) // the room's right and bottom edges are exactly on the plot's
    expect(screen.getByText('To the right: 0 m. Below: 0 m.')).toBeInTheDocument()
  })

  it('has no position fields for a plan with no rooms, since there is no house to measure from', () => {
    show({ plot: PLOT, rooms: [] })
    expect(screen.queryByLabelText(/Space to the left/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /in the middle of the plot/ })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Plot width in metres')).toBeInTheDocument()
  })

  it('centres the house in the plot', () => {
    const { onChange } = show({ plot: { x: 10, y: 10, width: 8, height: 7 } })
    fireEvent.click(screen.getByRole('button', { name: 'Put the house in the middle of the plot' }))
    expect(onChange).toHaveBeenCalledWith({ x: -2, y: -2, width: 8, height: 7 })
  })

  it('takes the plot away, and says so', () => {
    const { onChange } = show({ plot: PLOT })
    fireEvent.click(screen.getByRole('button', { name: 'Remove the plot' }))
    expect(onChange).toHaveBeenCalledWith(null)
    expect(useToastStore.getState().toast.message).toBe('Plot removed.')
  })

  it('says nothing is wrong while every room is inside the plot', () => {
    show({ plot: PLOT })
    expect(screen.queryByText(/is outside the plot/)).not.toBeInTheDocument()
  })

  it('warns, in plain words, about a room that sticks out past the plot', () => {
    show({ plot: { x: 0, y: 0, width: 7.4, height: 3 }, rooms: [room(), room({ id: 2, name: 'Bedroom 2', x: 3.7 })] })
    expect(screen.getByText('Bedroom 2 is outside the plot by 0.3 m.')).toBeInTheDocument()
    expect(screen.queryByText(/Move the plot .* or move the room back inside/)).not.toBeInTheDocument() // (said in the Help)
  })

  it('shows the warning in feet on a plan in feet, and for every room that is out', () => {
    show({ unit: 'ft', plot: { x: 0, y: 0, width: 3, height: 2 }, rooms: [room({ name: 'Hall' }), room({ id: 2, name: 'Den', x: 0, y: 5, height: 1 })] })
    expect(screen.getByText('Hall is outside the plot by 3.3 ft.')).toBeInTheDocument()
    expect(screen.getByText('Den is outside the plot by 13.1 ft.')).toBeInTheDocument()
  })

  it('bare, for the side panel: no heading of its own, with a plot or without', () => {
    const { unmount } = show({ bare: true })
    expect(screen.queryByText('Plot')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add a plot' })).toBeInTheDocument()
    unmount()
    show({ bare: true, plot: PLOT })
    expect(screen.queryByText('Plot')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Remove the plot' })).toBeInTheDocument()
  })
})
