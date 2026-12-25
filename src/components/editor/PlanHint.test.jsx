// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import PlanHint from './PlanHint'
import { getColors } from '../../theme'

const color = getColors(false)
const show = (props) => render(<PlanHint color={color} isMobile={false} landscapePhone={false} {...props} />)

describe('the hint under the plan', () => {
  it('is one short line, with the rest a button away', () => {
    show()
    expect(screen.getByText(/Scroll to zoom · Drag empty space to pan/)).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Tips for the plan' })).not.toBeInTheDocument()
    const more = screen.getByRole('button', { name: 'More tips' })
    expect(more).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(more)
    expect(screen.getByRole('list', { name: 'Tips for the plan' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hide tips' })).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Hide tips' }))
    expect(screen.queryByRole('list', { name: 'Tips for the plan' })).not.toBeInTheDocument()
  })

  it('keeps every gesture findable: a mouse gets the double-click ones, a finger the double-tap ones', () => {
    const { unmount } = show()
    fireEvent.click(screen.getByRole('button', { name: 'More tips' }))
    expect(screen.getByText(/Double-click empty space to select every room/)).toBeInTheDocument()
    expect(screen.getByText(/type an exact length/)).toBeInTheDocument()
    expect(screen.getByText(/round handle on a selected wall/)).toBeInTheDocument()
    unmount()

    show({ isMobile: true })
    fireEvent.click(screen.getByRole('button', { name: 'More tips' }))
    expect(screen.getByText(/Double-tap empty space to select every room/)).toBeInTheDocument()
    expect(screen.getByText(/Pinch to zoom, drag empty space to pan/)).toBeInTheDocument()
    expect(screen.getByText(/slide it along/)).toBeInTheDocument()
  })

  it('is short enough on a phone to fit beside the ⚙ button, and says to use it when held sideways', () => {
    const { unmount } = show({ isMobile: true })
    expect(screen.getByText('Pinch to zoom · Drag to pan · Tap a room to edit it')).toBeInTheDocument()
    unmount()
    show({ isMobile: true, landscapePhone: true })
    expect(screen.getByText(/Tap ⚙ for room options/)).toBeInTheDocument()
  })

  it('sits in the part of the page where touch screens get 44 px controls', () => {
    show({ isMobile: true })
    expect(screen.getByRole('button', { name: 'More tips' }).closest('[data-roomy]')).not.toBeNull()
  })
})
