// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import WallCutSlider from './WallCutSlider'
import { getColors } from '../../theme'

const color = getColors(false)
const show = (props) => {
  const onChange = vi.fn()
  render(<WallCutSlider cutHeight={null} unit="m" onChange={onChange} color={color} {...props} />)
  return { onChange, slider: screen.getByRole('slider', { name: 'Walls' }) }
}

describe('the Walls slider', () => {
  it('sits at the far right and says "Full height" while the walls are not lowered', () => {
    const { slider } = show()
    expect(slider).toHaveValue('3')
    expect(slider).toHaveAttribute('aria-valuetext', 'Full height')
    expect(screen.getByText('Full height')).toBeInTheDocument()
  })

  it('shows how high the walls are, in the unit the plan is shown in', () => {
    const { slider } = show({ cutHeight: 1.2 })
    expect(slider).toHaveValue('1.2')
    expect(screen.getByText('1.2m high')).toBeInTheDocument()
    expect(slider).toHaveAttribute('aria-valuetext', '1.2m above the floor')
  })

  it('follows the unit', () => {
    show({ cutHeight: 0.9144, unit: 'yd' })
    expect(screen.getByText('1.00yd high')).toBeInTheDocument()
  })

  it('reports the new height in metres as it slides, up to the full height at the far right', () => {
    const { slider, onChange } = show({ cutHeight: 1.2 })
    fireEvent.change(slider, { target: { value: '0.8' } })
    expect(onChange).toHaveBeenLastCalledWith(0.8)
    fireEvent.change(slider, { target: { value: '3' } })
    expect(onChange).toHaveBeenLastCalledWith(3)
  })

  it('goes from the lowest cut to the full wall in small steps, so it can be set with the arrow keys too', () => {
    const { slider } = show()
    expect(slider).toHaveAttribute('min', '0.3')
    expect(slider).toHaveAttribute('max', '3')
    expect(slider).toHaveAttribute('step', '0.05')
  })

  it('explains itself on hover, in plain words', () => {
    const { slider } = show()
    expect(slider.title).toMatch(/Lower the walls to see into the house/)
  })
})
