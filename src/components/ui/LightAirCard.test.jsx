// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import LightAirCard from './LightAirCard'
import useHouseStore from '../../store/useHouseStore'
import { INITIAL_ROOMS } from '../../constants/initialLayout'
import { TEMPLATES, buildTemplate } from '../../constants/templates'
import { getColors } from '../../theme'

const color = getColors(false)
const open = () => {
  render(<LightAirCard color={color} sectionHeader={{ fontSize: 12 }} />)
  fireEvent.click(screen.getByRole('button', { name: 'Light and air hints' }))
}
const roomItem = (name) => screen.getByText(name, { selector: 'div' }).closest('li')

beforeEach(() => {
  localStorage.clear()
  useHouseStore.setState({ rooms: INITIAL_ROOMS, north: null, unit: 'ft', activeView: '2d', walking: false })
})
afterEach(cleanup)

describe('LightAirCard', () => {
  it('is just a heading and a button before anything is opened, and calls its hints rules of thumb once it is', () => {
    render(<LightAirCard color={color} sectionHeader={{ fontSize: 12 }} />)
    expect(screen.getByText('Light and air')).toBeInTheDocument()
    expect(screen.queryByText(/Rules of thumb/)).toBeNull()
    expect(screen.queryByText(/Which way each room/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Light and air hints' }))
    expect(screen.getByText('Rules of thumb, not building rules.')).toBeInTheDocument()
  })

  it('cannot be opened for an empty plan', () => {
    useHouseStore.setState({ rooms: [] })
    render(<LightAirCard color={color} sectionHeader={{ fontSize: 12 }} />)
    expect(screen.getByRole('button', { name: 'Light and air hints' })).toBeDisabled()
  })

  it('lists the rooms with a hint for each that needs one, and says plainly when there is none', () => {
    open()
    expect(screen.getByText('Rules of thumb, not building rules.')).toBeInTheDocument()
    expect(within(roomItem('Bedroom 1')).getByText('Nothing to point out.')).toBeInTheDocument()
    expect(within(roomItem('Bedroom 2')).getByText(/Windows on one side only: cross-ventilation is poor/)).toBeInTheDocument()
    expect(within(roomItem('Co. Toilet 3')).getByText(/stays fresher with a window or an exhaust fan/)).toBeInTheDocument()
    expect(within(roomItem('Kitchen Dining')).getByText(/borrow light and air/)).toBeInTheDocument()
    expect(screen.queryByText(/The rules of thumb:/)).toBeNull() // (said in the Help)
  })

  it('asks for north when it is not set, and shows no direction until it is', () => {
    open()
    const prompt = screen.getByRole('group', { name: 'Set which way north points' })
    expect(within(prompt).getByText(/Set north first/)).toBeInTheDocument()
    expect(screen.queryByText(/facing/)).toBeNull()
    expect(screen.queryByText(/afternoon sun/)).toBeNull()
    expect(useHouseStore.getState().north).toBeNull() // (asking does not set it)
  })

  it('shows which way the windows face once north is chosen, from the prompt itself', () => {
    open()
    fireEvent.click(screen.getByRole('button', { name: 'North points up' }))
    expect(useHouseStore.getState().north).toBe(0)
    expect(screen.queryByRole('group', { name: 'Set which way north points' })).toBeNull()
    expect(within(roomItem('Bedroom 2')).getByText(/facing north/)).toBeInTheDocument()
    expect(within(roomItem('Bedroom 1')).getByText(/facing north and west|facing west and north/)).toBeInTheDocument()
    expect(within(roomItem('Bedroom 1')).getByText(/strong afternoon sun/)).toBeInTheDocument()
  })

  it('follows north when it is changed, and makes no change to the plan', () => {
    useHouseStore.setState({ north: 90 })
    const before = JSON.stringify(useHouseStore.getState().rooms)
    open()
    expect(within(roomItem('Bedroom 3')).getByText(/facing north/)).toBeInTheDocument()
    expect(JSON.stringify(useHouseStore.getState().rooms)).toBe(before)
  })

  it('names rooms it cannot read, and says why they are left out', () => {
    useHouseStore.setState({ rooms: [{ ...INITIAL_ROOMS[0] }, { ...INITIAL_ROOMS[1], name: 'Zorg' }, { ...INITIAL_ROOMS[2], name: '' }] })
    open()
    expect(screen.getByText('Left out, as the name does not say what the room is for: Zorg.')).toBeInTheDocument()
  })

  it('does not dead-end when no room has a name it knows', () => {
    useHouseStore.setState({ rooms: [{ ...INITIAL_ROOMS[0], name: 'Zorg' }] })
    open()
    expect(screen.getByText('No rooms yet.')).toBeInTheDocument()
    expect(screen.getByText(/Left out, as the name does not say/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(screen.queryByText('No rooms yet.')).toBeNull()
  })

  it('groups rooms by floor in a house with more than one', () => {
    useHouseStore.setState({ rooms: [...INITIAL_ROOMS, { ...INITIAL_ROOMS[0], id: 99, name: 'Bedroom 4', level: 1 }] })
    open()
    expect(screen.getByRole('heading', { name: 'Ground floor' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Level 1' })).toBeInTheDocument()
  })

  it.each(TEMPLATES.map((t) => [t.title, t.key]))('opens on the %s template without a problem', (_, key) => {
    useHouseStore.setState({ rooms: buildTemplate(key), north: 30 })
    open()
    expect(screen.getByText('Rules of thumb, not building rules.')).toBeInTheDocument()
    expect(screen.getAllByText('Bedroom', { exact: false }).length).toBeGreaterThan(0)
  })

  it('bare, for the side panel: just the button, with no heading of its own', () => {
    render(<LightAirCard bare color={color} sectionHeader={{ fontSize: 12 }} />)
    expect(screen.queryByText('Light and air')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Light and air hints' })).toBeInTheDocument()
  })
})
