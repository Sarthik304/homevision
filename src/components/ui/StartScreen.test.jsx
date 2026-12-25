// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import StartScreen from './StartScreen'
import useHouseStore from '../../store/useHouseStore'
import useDesignsStore from '../../store/useDesignsStore'
import { INITIAL_ROOMS } from '../../constants/initialLayout'
import { writeAutosave } from '../../utils/autosave'

const KEY = 'homevision:welcome-dismissed'

beforeEach(() => {
  localStorage.clear()
  window.history.replaceState(null, '', '/')
  useHouseStore.setState({ rooms: INITIAL_ROOMS, activeLevel: 0, darkMode: false, unit: 'ft' })
  useDesignsStore.setState({ activeDesignId: 'd1', activeDesignName: 'Mine' })
})

describe('the first-visit start screen', () => {
  it('asks where to begin, with a ready-made home, a blank plot, the sample home, and an upload that is not there yet', () => {
    render(<StartScreen />)
    expect(screen.getByText('Welcome to HomeVision')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Start from a ready-made home/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Start with a blank plot/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Explore the sample home/ })).toBeInTheDocument()
    const upload = screen.getByText('Upload my floor plan').closest('[aria-disabled]')
    expect(upload).toHaveAttribute('aria-disabled', 'true')
    expect(upload).toHaveTextContent('Coming soon')
    expect(screen.queryByRole('button', { name: /Upload my floor plan/ })).not.toBeInTheDocument() // (not something to press)
  })

  it('keeps the sample home when it is chosen, and does not come back', () => {
    const { unmount } = render(<StartScreen />)
    fireEvent.click(screen.getByRole('button', { name: /Explore the sample home/ }))
    expect(screen.queryByText('Welcome to HomeVision')).not.toBeInTheDocument()
    expect(useHouseStore.getState().rooms).toBe(INITIAL_ROOMS)
    expect(localStorage.getItem(KEY)).toBe('1')
    unmount()
    render(<StartScreen />)
    expect(screen.queryByText('Welcome to HomeVision')).not.toBeInTheDocument()
  })

  it('closing it with the × is the same as the sample', () => {
    render(<StartScreen />)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByText('Welcome to HomeVision')).not.toBeInTheDocument()
    expect(useHouseStore.getState().rooms).toBe(INITIAL_ROOMS)
    expect(localStorage.getItem(KEY)).toBe('1')
  })

  it('starts a blank plot, as a new design', () => {
    render(<StartScreen />)
    fireEvent.click(screen.getByRole('button', { name: /Start with a blank plot/ }))
    expect(useHouseStore.getState().rooms).toEqual([])
    expect(useDesignsStore.getState().activeDesignId).toBeNull()
    expect(screen.queryByText('Welcome to HomeVision')).not.toBeInTheDocument()
    expect(localStorage.getItem(KEY)).toBe('1')
  })

  it('shows the ready-made homes, loads the one picked as a new design, and can go back first', () => {
    render(<StartScreen />)
    fireEvent.click(screen.getByRole('button', { name: /Start from a ready-made home/ }))
    expect(screen.getByText('Pick a home to start from')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^Plan of the home/ })).toHaveLength(4)
    fireEvent.click(screen.getByRole('button', { name: '← Back' }))
    expect(screen.getByText('Welcome to HomeVision')).toBeInTheDocument()
    expect(useHouseStore.getState().rooms).toBe(INITIAL_ROOMS) // (nothing changed by looking)
    fireEvent.click(screen.getByRole('button', { name: /Start from a ready-made home/ }))
    fireEvent.click(screen.getByRole('button', { name: /^Plan of the home\s*1 BHK/ }))
    expect(useHouseStore.getState().rooms.map((r) => r.name)).toEqual(['Living Room', 'Kitchen', 'Toilet', 'Bedroom'])
    expect(useDesignsStore.getState().activeDesignId).toBeNull()
    expect(screen.queryByText('Pick a home to start from')).not.toBeInTheDocument()
    expect(localStorage.getItem(KEY)).toBe('1')
  })

  it('stays away once it has been dealt with', () => {
    localStorage.setItem(KEY, '1')
    render(<StartScreen />)
    expect(screen.queryByText('Welcome to HomeVision')).not.toBeInTheDocument()
  })

  it('stays away from someone who came to look at a plan they were sent', () => {
    window.history.replaceState(null, '', '/?design=0b0f6d0a-0000-4000-8000-000000000000')
    render(<StartScreen />)
    expect(screen.queryByText('Welcome to HomeVision')).not.toBeInTheDocument()
    expect(localStorage.getItem(KEY)).toBeNull() // (it is still there for the day they come for their own plan)
  })

  it('stays away from a browser that already holds a plan', () => {
    writeAutosave({ rooms: INITIAL_ROOMS, unit: 'ft', darkMode: false, lightTone: 'neutral', roomLabels: true, dimensionLines: false })
    render(<StartScreen />)
    expect(screen.queryByText('Welcome to HomeVision')).not.toBeInTheDocument()
  })
})
