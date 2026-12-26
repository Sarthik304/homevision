// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import BriefCard from './BriefCard'
import useHouseStore from '../../store/useHouseStore'
import { INITIAL_ROOMS } from '../../constants/initialLayout'
import { getColors } from '../../theme'

const color = getColors(false)
const open = () => render(<BriefCard color={color} sectionHeader={{ fontSize: 12 }} />)

beforeEach(() => {
  localStorage.clear()
  useHouseStore.setState({ rooms: INITIAL_ROOMS, brief: null, activeView: '2d', walking: false })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('BriefCard', () => {
  it('invites you to write the brief, then says how much of it is answered', () => {
    const { unmount } = open()
    expect(screen.getByText(/Write down what you want from the home/)).toBeInTheDocument()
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
    expect(screen.getByText(/Take this to the site/)).toBeInTheDocument()
  })

  it('opens the shopping list and quantities, counted from the plan', () => {
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Shopping list and quantities' }))
    expect(screen.getByText(/Counted from your plan, so check each figure on site/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(screen.queryByText(/Counted from your plan, so check each figure on site/)).toBeNull()
  })

  it('cannot make the pack or the lists for an empty plan', () => {
    useHouseStore.setState({ rooms: [] })
    open()
    expect(screen.getByRole('button', { name: 'Plan pack for my architect' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Shopping list and quantities' })).toBeDisabled()
  })

  it('says plainly when the browser blocks the new window', async () => {
    vi.spyOn(window, 'open').mockReturnValue(null)
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Plan pack for my architect' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Your browser blocked the new window. Allow pop-ups for this site, then try again.')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Plan pack for my architect' })).toBeEnabled())
  })
})
