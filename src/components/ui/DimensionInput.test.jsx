// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import DimensionInput from './DimensionInput'

describe('DimensionInput', () => {
  it('has the accessible name it is given, so a screen reader says what the number is', () => {
    render(<DimensionInput label="Room width" valueMeters={3} unit="m" min={1} onCommit={() => {}} />)
    expect(screen.getByRole('spinbutton', { name: 'Room width' })).toHaveValue(3)
  })

  it('shows the value in the chosen unit', () => {
    render(<DimensionInput label="Width" valueMeters={3} unit="ft" min={1} onCommit={() => {}} />)
    expect(Number(screen.getByLabelText('Width').value)).toBeCloseTo(9.8, 1)
  })

  it('passes a typed value on in metres, and clamps to the minimum when you leave the field', () => {
    const onCommit = vi.fn()
    render(<DimensionInput label="Width" valueMeters={3} unit="m" min={1} onCommit={onCommit} />)
    const field = screen.getByLabelText('Width')
    fireEvent.change(field, { target: { value: '4.5' } })
    expect(onCommit).toHaveBeenLastCalledWith(4.5)
    fireEvent.change(field, { target: { value: '0.2' } })
    fireEvent.blur(field)
    expect(onCommit).toHaveBeenLastCalledWith(1)
  })
})
