// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import EmptyPlanCard from './EmptyPlanCard'
import { getColors } from '../../theme'

const color = getColors(false)
const show = (props = {}) => render(<EmptyPlanCard unit="ft" color={color} onAdd={() => {}} onUseSample={() => {}} {...props} />)

describe('EmptyPlanCard', () => {
  it('says the plot is empty and offers the four usual rooms, each with its size in the unit shown', () => {
    show()
    expect(screen.getByText('Your plot is empty')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Living room/ })).toHaveTextContent('15 × 12 ft')
    expect(screen.getByRole('button', { name: /Bedroom/ })).toHaveTextContent('12 × 12 ft')
    expect(screen.getByRole('button', { name: /Kitchen/ })).toHaveTextContent('10 × 10 ft')
    expect(screen.getByRole('button', { name: /Toilet/ })).toHaveTextContent('5 × 7 ft')
  })

  it('writes the sizes in metres for a plan in metres', () => {
    show({ unit: 'm' })
    expect(screen.getByRole('button', { name: /Bedroom/ })).toHaveTextContent('3.5 × 3.5 m')
  })

  it('adds the room that is tapped', () => {
    const onAdd = vi.fn()
    show({ onAdd })
    fireEvent.click(screen.getByRole('button', { name: /Kitchen/ }))
    expect(onAdd).toHaveBeenCalledWith('kitchen')
  })

  it('has a way out to the sample home, so it is never a dead end', () => {
    const onUseSample = vi.fn()
    show({ onUseSample })
    fireEvent.click(screen.getByRole('button', { name: /sample home/ }))
    expect(onUseSample).toHaveBeenCalled()
  })

  it('has finger-sized buttons', () => {
    show()
    screen.getAllByRole('button').forEach((button) => expect(parseInt(button.style.minHeight, 10)).toBeGreaterThanOrEqual(44))
  })
})
