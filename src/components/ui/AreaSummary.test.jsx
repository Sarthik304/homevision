// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import AreaSummary from './AreaSummary'
import { INITIAL_ROOMS } from '../../constants/initialLayout'
import { getColors } from '../../theme'

const color = getColors(false)
const header = { fontSize: 11 }
const room = (extra) => ({ id: 1, name: 'Hall', x: 0, y: 0, width: 5, height: 4, shape: 'rect', ...extra })
const show = (rooms, extra = {}) => render(<AreaSummary rooms={rooms} activeLevel={0} unit="m" color={color} sectionHeader={header} {...extra} />)

describe('AreaSummary', () => {
  it('shows the carpet and built-up area of a one-floor home on one line, in the unit shown', () => {
    show([room()])
    const row = screen.getByRole('row', { name: /Whole home/ })
    expect(within(row).getByText('18.0 m²')).toBeInTheDocument() // (5 - 0.23) x (4 - 0.23)
    expect(within(row).getByText('22.1 m²')).toBeInTheDocument() // (5 + 0.23) x (4 + 0.23)
    expect(screen.queryByRole('row', { name: /Ground floor/ })).not.toBeInTheDocument()
  })

  it('uses the unit the plan is in', () => {
    show([room()], { unit: 'ft' })
    expect(screen.getByText('194 sq ft')).toBeInTheDocument()
  })

  it('shows each floor and the whole home when there are several', () => {
    show([room(), room({ id: 2, name: 'Bedroom', level: 1, width: 3, height: 3 })])
    expect(screen.getByRole('row', { name: /Ground floor/ })).toBeInTheDocument()
    expect(screen.getByRole('row', { name: /Level 1/ })).toBeInTheDocument()
    expect(screen.getByRole('row', { name: /Whole home/ })).toBeInTheDocument()
  })

  it('keeps how it is worked out, and the room-by-room carpet, behind one button', () => {
    show(INITIAL_ROOMS)
    expect(screen.queryByText(/is the floor you can walk on/)).not.toBeInTheDocument()
    const toggle = screen.getByRole('button', { name: /How these are worked out/ })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText(/is the floor you can walk on/)).toBeInTheDocument()
    expect(screen.getByText(/the carpet area plus all the walls/)).toBeInTheDocument()
    expect(screen.getByText(/not a legal figure/)).toBeInTheDocument()
    expect(screen.getByText('Living Room')).toBeInTheDocument() // the breakdown by room
  })

  it('has a button big enough to press', () => {
    show([room()])
    expect(screen.getByRole('button', { name: /How these are worked out/ }).style.minHeight).toBe('44px')
  })

  describe('with a plot', () => {
    const plot = { x: -2, y: -2, width: 9, height: 8 } // 72 m², round a 5 x 4 m room
    const plotTable = () => screen.getByRole('table', { name: 'Plot' })

    it('adds nothing when there is no plot, so the sample home reads as it always has', () => {
      show(INITIAL_ROOMS)
      expect(screen.queryByRole('table', { name: 'Plot' })).not.toBeInTheDocument()
      expect(screen.queryByText('Plot area')).not.toBeInTheDocument()
      expect(screen.queryByText('Open space outside')).not.toBeInTheDocument()
    })

    it('gives the plot area, what the ground floor covers and the open space left outside it', () => {
      show([room()], { plot })
      const rows = within(plotTable()).getAllByRole('row')
      expect(rows.map((r) => r.textContent)).toEqual([
        'Plot area72.0 m²',
        'Built-up on the ground floor31% of the plot22.1 m²',
        'Open space outside69% of the plot49.9 m²',
      ])
    })

    it('says in the unit the plan is shown in', () => {
      show([room()], { plot, unit: 'ft' })
      expect(within(plotTable()).getByText('775 sq ft')).toBeInTheDocument()
    })

    it('counts only the ground floor: a floor above uses no more land', () => {
      show([room(), room({ id: 2, name: 'Bedroom', level: 1 })], { plot })
      expect(within(plotTable()).getByText('49.9 m²')).toBeInTheDocument()
    })

    it('says the house fills the plot, not a minus figure, when it does', () => {
      show([room()], { plot: { x: 0, y: 0, width: 5, height: 4 } })
      const row = within(plotTable()).getByRole('row', { name: /Open space outside/ })
      expect(row).toHaveTextContent('The house fills the plot')
      expect(row).toHaveTextContent('None')
    })

    it('explains each figure under the "how these are worked out" button, and says what happens when a room sticks out', () => {
      show([room({ x: 8 })], { plot })
      fireEvent.click(screen.getByRole('button', { name: /How these are worked out/ }))
      expect(screen.getByText(/is the size of the land you marked/)).toBeInTheDocument()
      expect(screen.getByText(/Upper floors stand on top of it/)).toBeInTheDocument()
      expect(screen.getByText(/the land left over for parking, a garden or a path/)).toBeInTheDocument()
      expect(screen.getByText(/Part of the house is outside the plot/)).toBeInTheDocument()
    })

    it('leaves out the sticking-out note when nothing sticks out', () => {
      show([room()], { plot })
      fireEvent.click(screen.getByRole('button', { name: /How these are worked out/ }))
      expect(screen.queryByText(/Part of the house is outside the plot/)).not.toBeInTheDocument()
    })
  })

  it('shows nothing for a plan with no rooms', () => {
    const { container } = show([])
    expect(container).toBeEmptyDOMElement()
  })
})
