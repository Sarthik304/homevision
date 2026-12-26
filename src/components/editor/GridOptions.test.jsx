// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import GridOptions from './GridOptions'
import { getColors } from '../../theme'

const color = getColors(false)
const show = (props) => render(<GridOptions color={color} unit="ft" step="medium" onStep={() => {}} {...props} />)

describe('the grid snap size', () => {
  it('offers 1, 3 and 6 inches on a plan in feet, with the chosen one pressed', () => {
    show()
    expect(screen.getByRole('group', { name: 'Grid snap size' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Snap to every 1 inch' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'Snap to every 3 inches' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Snap to every 6 inches' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByText('3 in')).toBeInTheDocument()
  })

  it('offers centimetres on a plan in metres', () => {
    show({ unit: 'm', step: 'coarse' })
    expect(screen.getByRole('button', { name: 'Snap to every 1 centimetre' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Snap to every 5 centimetres' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'Snap to every 10 centimetres' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('tells which size was picked', () => {
    const onStep = vi.fn()
    show({ onStep })
    fireEvent.click(screen.getByRole('button', { name: 'Snap to every 6 inches' }))
    expect(onStep).toHaveBeenCalledWith('coarse')
    fireEvent.click(screen.getByRole('button', { name: 'Snap to every 1 inch' }))
    expect(onStep).toHaveBeenLastCalledWith('fine')
  })

  it('asks for a 44 px target on a touch screen', () => {
    show()
    expect(screen.getByRole('group', { name: 'Grid snap size' })).toHaveAttribute('data-roomy')
  })
})
