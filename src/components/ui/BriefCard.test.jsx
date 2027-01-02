// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import BriefCard from './BriefCard'
import useHouseStore from '../../store/useHouseStore'
import { INITIAL_ROOMS } from '../../constants/initialLayout'
import { getColors } from '../../theme'

const color = getColors(false)
const open = (props) => render(<BriefCard color={color} sectionHeader={{ fontSize: 12 }} {...props} />)

beforeEach(() => {
  localStorage.clear()
  useHouseStore.setState({ rooms: INITIAL_ROOMS, brief: null, activeView: '2d', walking: false })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('BriefCard', () => {
  it('offers to write the brief, then says how much of it is answered', () => {
    const { unmount } = open()
    expect(screen.queryByText(/questions answered/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Write the brief' })).toBeInTheDocument()
    unmount()
    useHouseStore.setState({ brief: { adults: 2, mustHave: 'Parking', budget: '40 lakh' } })
    open()
    expect(screen.getByText('Brief: 3 of 14 questions answered.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Edit the brief' })).toBeInTheDocument()
  })

  it('opens the brief form, and the measuring checklist', () => {
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Write the brief' }))
    expect(screen.getByLabelText('Must-haves')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(screen.queryByLabelText('Must-haves')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Measuring checklist' }))
    expect(screen.getByText(/\d+ of \d+ checked/)).toBeInTheDocument()
  })

  it('opens the shopping list and quantities, counted from the plan', () => {
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Shopping list and quantities' }))
    expect(screen.getByText(/Counted from the plan\. Check on site before you buy/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(screen.queryByText(/Counted from the plan\. Check on site before you buy/)).toBeNull()
  })

  it('opens the cost estimate, beside the shopping list, which says no rates are typed yet', () => {
    open()
    const names = screen.getAllByRole('button').map((b) => b.textContent)
    expect(names.indexOf('Cost estimate')).toBe(names.indexOf('Shopping list and quantities') + 1)
    fireEvent.click(screen.getByRole('button', { name: 'Cost estimate' }))
    expect(screen.getByText('No rates typed yet.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(screen.queryByText('No rates typed yet.')).toBeNull()
  })

  it('cannot make the pack or the lists for an empty plan', () => {
    useHouseStore.setState({ rooms: [] })
    open()
    expect(screen.getByRole('button', { name: 'Plan pack for my architect' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Shopping list and quantities' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cost estimate' })).toBeDisabled()
  })

  it('says plainly when the browser blocks the new window', async () => {
    vi.spyOn(window, 'open').mockReturnValue(null)
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Plan pack for my architect' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Your browser blocked the new window. Allow pop-ups for this site, then try again.')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Plan pack for my architect' })).toBeEnabled())
  })

  it('bare, for the side panel: the buttons, with no heading of its own', () => {
    open({ bare: true })
    expect(screen.queryByText('For your architect')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Write the brief' })).toBeInTheDocument()
  })
})
