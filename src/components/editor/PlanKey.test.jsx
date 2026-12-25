// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import PlanKey from './PlanKey'
import { getColors } from '../../theme'
import { SCALE } from '../../constants/floorPlan'

const color = getColors(false)
const show = (props) => render(<PlanKey color={color} unit="ft" zoom={1} north={null} onNorth={() => {}} {...props} />)
const barWidth = () => Number(document.querySelector('[data-scale-bar]').style.width.replace('px', ''))

describe('the scale bar', () => {
  it('is a round length in the plan’s unit, as long on the screen as that length is', () => {
    show({ zoom: 1 }) // 20 px a metre
    expect(screen.getByRole('img', { name: 'Scale bar: this long is 10 ft' })).toBeInTheDocument()
    expect(barWidth()).toBeCloseTo(10 * 0.3048 * SCALE, 5)
  })

  it('changes with the zoom and with the unit', () => {
    const { rerender } = show({ zoom: 1 })
    rerender(<PlanKey color={color} unit="ft" zoom={3} north={null} onNorth={() => {}} />)
    expect(screen.getByRole('img', { name: 'Scale bar: this long is 5 ft' })).toBeInTheDocument()
    rerender(<PlanKey color={color} unit="m" zoom={3} north={null} onNorth={() => {}} />)
    expect(screen.getByRole('img', { name: 'Scale bar: this long is 1 m' })).toBeInTheDocument()
    expect(barWidth()).toBeLessThanOrEqual(110)
  })
})

describe('the compass', () => {
  it('invites you to set north while it is not set, and the panel starts closed', () => {
    show()
    const button = screen.getByRole('button', { name: 'Set which way north points' })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('group', { name: 'Which way is north' })).not.toBeInTheDocument()
  })

  it('opens a panel with the choices, and says where north is once it is set', () => {
    const { rerender } = show()
    fireEvent.click(screen.getByRole('button', { name: 'Set which way north points' }))
    const panel = screen.getByRole('group', { name: 'Which way is north' })
    expect(panel).toHaveTextContent('Not set yet')
    ;['Up', 'Right', 'Down', 'Left'].forEach((name) => expect(screen.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'false'))
    expect(screen.queryByRole('button', { name: 'Don’t show north' })).not.toBeInTheDocument()

    rerender(<PlanKey color={color} unit="ft" zoom={1} north={90} onNorth={() => {}} />)
    expect(screen.getByRole('status')).toHaveTextContent('90° — north points to the right')
    expect(screen.getByRole('button', { name: 'Right' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Up' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: /^North: 90°/ })).toBeInTheDocument()
  })

  it('sets north from the four choices, the slider, and clears it', () => {
    const onNorth = vi.fn()
    show({ onNorth, north: 40 })
    fireEvent.click(screen.getByRole('button', { name: /^North: 40°/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Down' }))
    expect(onNorth).toHaveBeenLastCalledWith(180)
    fireEvent.change(screen.getByRole('slider', { name: /North, degrees clockwise/ }), { target: { value: '123' } })
    expect(onNorth).toHaveBeenLastCalledWith(123)
    fireEvent.click(screen.getByRole('button', { name: 'Don’t show north' }))
    expect(onNorth).toHaveBeenLastCalledWith(null)
  })

  it('closes with Done and with Escape, which gives the focus back to the compass button', () => {
    show()
    const button = screen.getByRole('button', { name: 'Set which way north points' })
    fireEvent.click(button)
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(screen.queryByRole('group', { name: 'Which way is north' })).not.toBeInTheDocument()
    fireEvent.click(button)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('group', { name: 'Which way is north' })).not.toBeInTheDocument()
    expect(button).toHaveFocus()
  })
})
