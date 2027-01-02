// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import VastuCard from './VastuCard'
import useHouseStore from '../../store/useHouseStore'
import { INITIAL_ROOMS } from '../../constants/initialLayout'
import { TEMPLATES, buildTemplate } from '../../constants/templates'
import { getColors } from '../../theme'

const color = getColors(false)
const show = () => {
  render(<VastuCard color={color} sectionHeader={{ fontSize: 12 }} />)
  fireEvent.click(screen.getByRole('button', { name: 'Show Vastu checks' }))
}
const checkItem = (title) => screen.getByText(title, { selector: 'strong' }).closest('li')

beforeEach(() => {
  localStorage.clear()
  useHouseStore.setState({ rooms: INITIAL_ROOMS, north: null, unit: 'ft', activeView: '2d', walking: false })
})
afterEach(cleanup)

describe('VastuCard', () => {
  it('is off by default and says in one line what Vastu is here: a tradition, not a building rule', () => {
    render(<VastuCard color={color} sectionHeader={{ fontSize: 12 }} />)
    expect(screen.getByText('Vastu (optional)')).toBeInTheDocument()
    expect(screen.getByText('A tradition, not a building rule.')).toBeInTheDocument()
    expect(screen.queryByText(/opinions differ/)).toBeNull() // (said in the Help)
    expect(screen.getByRole('button', { name: 'Show Vastu checks' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('Kitchen')).toBeNull()
    expect(screen.queryByText('Matches')).toBeNull()
    expect(screen.queryByRole('group', { name: 'Set which way north points' })).toBeNull()
  })

  it('does nothing to the plan when it is off, and does not turn itself on with north', () => {
    useHouseStore.setState({ north: 0 })
    render(<VastuCard color={color} sectionHeader={{ fontSize: 12 }} />)
    expect(screen.queryByText('Matches')).toBeNull()
    expect(screen.queryByText('Differs')).toBeNull()
  })

  it('needs north, says so when it is turned on without one, and does not guess', () => {
    show()
    const prompt = screen.getByRole('group', { name: 'Set which way north points' })
    expect(within(prompt).getByText(/Set north first/)).toBeInTheDocument()
    expect(screen.queryByText('Matches')).toBeNull()
    expect(screen.queryByText('Differs')).toBeNull()
    expect(useHouseStore.getState().north).toBeNull()
  })

  it('shows the checks once north is chosen from the prompt', () => {
    show()
    fireEvent.click(screen.getByRole('button', { name: 'North points up' }))
    expect(useHouseStore.getState().north).toBe(0)
    expect(screen.queryByRole('group', { name: 'Set which way north points' })).toBeNull()
    ;['Kitchen', 'Pooja room', 'Main entrance', 'Master bedroom', 'Toilets and bathrooms'].forEach((title) => expect(screen.getByText(title, { selector: 'strong' })).toBeInTheDocument())
  })

  it('says Matches or Differs for each check, in words, and what the tradition suggests', () => {
    useHouseStore.setState({ north: 180 }) // (the sample's front door is on its bottom wall: with north down it faces north)
    show()
    const entrance = checkItem('Main entrance')
    expect(within(entrance).getByText('Matches')).toBeInTheDocument()
    expect(within(entrance).getByText('The main door (Living Room) faces north.')).toBeInTheDocument()
    expect(within(entrance).getByText(/Often suggested: Facing north, north-east or east/)).toBeInTheDocument()
    expect(within(entrance).getByText(/^Traditionally/)).toBeInTheDocument()
    act(() => useHouseStore.setState({ north: 0 }))
    expect(within(checkItem('Main entrance')).getByText('Differs')).toBeInTheDocument()
    expect(within(checkItem('Main entrance')).getByText('The main door (Living Room) faces south.')).toBeInTheDocument()
  })

  it('says Not checked, and what to do, when the plan has nothing to check it with', () => {
    useHouseStore.setState({ north: 0 })
    show()
    const pooja = checkItem('Pooja room')
    expect(within(pooja).getByText('Not checked')).toBeInTheDocument()
    expect(within(pooja).getByText(/Name a room Pooja to check this/)).toBeInTheDocument()
    expect(within(checkItem('Master bedroom')).getByText(/Give one that name to check this/)).toBeInTheDocument()
  })

  it('blocks and changes nothing in the plan', () => {
    useHouseStore.setState({ north: 0 })
    const before = JSON.stringify(useHouseStore.getState().rooms)
    show()
    expect(screen.queryByText(/Nothing on your plan is blocked or changed/)).toBeNull() // (said in the Help)
    expect(JSON.stringify(useHouseStore.getState().rooms)).toBe(before)
  })

  it('can be hidden again, and is off again the next time', () => {
    useHouseStore.setState({ north: 0 })
    show()
    expect(screen.getByText('Matches', { exact: false })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Hide Vastu checks' }))
    expect(screen.queryByText('Main entrance')).toBeNull()
    cleanup()
    render(<VastuCard color={color} sectionHeader={{ fontSize: 12 }} />)
    expect(screen.getByRole('button', { name: 'Show Vastu checks' })).toBeInTheDocument()
  })

  it('has a gentle word for an empty plan', () => {
    useHouseStore.setState({ rooms: [], north: 0 })
    show()
    expect(screen.getByText('No rooms yet.')).toBeInTheDocument()
  })

  it('never uses red for a difference', () => {
    useHouseStore.setState({ north: 0 })
    show()
    const badge = within(checkItem('Main entrance')).getByText('Differs')
    expect(badge.getAttribute('style')).not.toMatch(/rgb\(224, 7, 81\)/) // (the danger red)
  })

  it.each(TEMPLATES.map((t) => [t.title, t.key]))('works on the %s template', (_, key) => {
    useHouseStore.setState({ rooms: buildTemplate(key), north: 200 })
    show()
    expect(screen.getAllByText(/Matches|Differs|Not checked/).length).toBe(5)
  })

  it('bare, for the side panel: no heading of its own, but still off until it is asked for', () => {
    render(<VastuCard bare color={color} sectionHeader={{ fontSize: 12 }} />)
    expect(screen.queryByText('Vastu (optional)')).not.toBeInTheDocument()
    expect(screen.getByText('A tradition, not a building rule.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show Vastu checks' })).toHaveAttribute('aria-expanded', 'false')
  })
})
