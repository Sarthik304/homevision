// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import MeasureChecklist from './MeasureChecklist'
import useDesignsStore from '../../store/useDesignsStore'
import useHouseStore from '../../store/useHouseStore'
import { INITIAL_ROOMS } from '../../constants/initialLayout'
import { readChecks } from '../../utils/measureList'
import { getColors } from '../../theme'

const color = getColors(false)
const open = (props = {}) => render(<MeasureChecklist onClose={() => {}} color={color} {...props} />)

beforeEach(() => {
  localStorage.clear()
  useHouseStore.setState({ rooms: INITIAL_ROOMS, unit: 'ft' })
  useDesignsStore.setState({ activeDesignId: 'design-1' })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('MeasureChecklist', () => {
  it('lists what to measure, with what the plan says, grouped', () => {
    open()
    expect(screen.getByRole('heading', { name: 'The whole house' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Rooms' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Windows' })).toBeInTheDocument()
    expect(screen.getByText('Living Room: width × depth')).toBeInTheDocument()
    expect(screen.getByText('The plan says: 17.00ft × 13.25ft')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('0 of 36 checked')
    expect(screen.queryByText(/Take this to the site/)).toBeNull() // (said in the Help)
  })

  it('keeps one short line under the structure items: a mark is only a note, not an engineering check', () => {
    useHouseStore.setState({ rooms: [{ ...INITIAL_ROOMS[0], loadBearing: { top: true } }] })
    open()
    expect(screen.getByRole('heading', { name: /structural notes/i })).toBeInTheDocument()
    expect(screen.getByText('Only a note, not an engineering check.')).toBeInTheDocument()
  })
  it('ticks things off and keeps what was measured, for this design, in this browser', () => {
    open()
    fireEvent.click(screen.getAllByRole('checkbox')[0])
    fireEvent.change(screen.getByLabelText(/Measured on site: Overall width/), { target: { value: '43 ft 4 in' } })
    expect(screen.getByRole('status')).toHaveTextContent('1 of 36 checked')
    expect(readChecks('design-1')).toEqual({ 'house:0:width': { done: true, measured: '43 ft 4 in' } })
    expect(readChecks('plan')).toEqual({})
  })

  it('shows the ticks it kept the next time it is opened', () => {
    const { unmount } = open()
    fireEvent.click(screen.getAllByRole('checkbox')[1])
    unmount()
    open()
    expect(screen.getAllByRole('checkbox')[1]).toBeChecked()
    expect(screen.getByRole('status')).toHaveTextContent('1 of 36 checked')
  })

  it('clears the ticks, but only after asking', () => {
    open()
    fireEvent.click(screen.getAllByRole('checkbox')[0])
    fireEvent.click(screen.getByRole('button', { name: 'Clear ticks' }))
    expect(screen.getAllByRole('checkbox')[0]).toBeChecked()
    fireEvent.click(screen.getByRole('button', { name: 'Yes, clear them' }))
    expect(screen.getAllByRole('checkbox')[0]).not.toBeChecked()
    expect(readChecks('design-1')).toEqual({})
  })

  it('opens the printable checklist, and says plainly when the browser blocks it', () => {
    vi.spyOn(window, 'open').mockReturnValue(null)
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Print the checklist' }))
    expect(screen.getByRole('status')).toHaveTextContent('Your browser blocked the new window')
  })

  it('says there is nothing to measure for an empty plan', () => {
    useHouseStore.setState({ rooms: [] })
    open()
    expect(screen.getByText('Nothing to measure yet.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Print the checklist' })).toBeNull()
  })

  it('still works when the browser will not keep the ticks, and says so', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full')
    })
    open()
    fireEvent.click(screen.getAllByRole('checkbox')[0])
    expect(screen.getAllByRole('checkbox')[0]).toBeChecked()
    expect(screen.getByRole('status')).toHaveTextContent('Not saved: these last until you close the page.')
  })
})
