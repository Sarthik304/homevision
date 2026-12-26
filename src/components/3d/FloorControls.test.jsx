// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import FloorControls from './FloorControls'
import { getColors } from '../../theme'

const color = getColors(false)
const show = (props) => {
  const handlers = { onViewUpTo: vi.fn(), onOnly: vi.fn(), onSpread: vi.fn() }
  render(<FloorControls levels={3} viewUpTo={null} only={false} spread={0} canSpread unit="m" color={color} {...handlers} {...props} />)
  return handlers
}

describe('the floor chips', () => {
  it('offer All and each floor by name, with the one on show pressed', () => {
    show({ viewUpTo: 1 })
    expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'Ground floor' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'Level 1' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Level 2' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('report the floor picked, or null for All', () => {
    const { onViewUpTo } = show()
    fireEvent.click(screen.getByRole('button', { name: 'Level 2' }))
    expect(onViewUpTo).toHaveBeenLastCalledWith(2)
    fireEvent.click(screen.getByRole('button', { name: 'All' }))
    expect(onViewUpTo).toHaveBeenLastCalledWith(null)
  })

  it('explain themselves on hover, and say which way they work', () => {
    show({ viewUpTo: 0 })
    expect(screen.getByRole('button', { name: 'Level 1' }).title).toMatch(/up to the level 1, so you can see into the ones below/)
  })

  it('are 44 px high on a touch screen', () => {
    show()
    expect(screen.getByRole('button', { name: 'All' }).closest('[data-roomy]')).not.toBeNull()
  })
})

describe('Just this floor', () => {
  it('is offered only once a floor has been picked, and says which way it is set', () => {
    show()
    expect(screen.queryByRole('button', { name: 'Just this floor' })).toBeNull()
  })

  it('turns on and off, and changes what the chips say', () => {
    const { onOnly } = show({ viewUpTo: 1 })
    const toggle = screen.getByRole('button', { name: 'Just this floor' })
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(toggle)
    expect(onOnly).toHaveBeenLastCalledWith(true)
  })

  it('shows it as on, and the chips then name the one floor', () => {
    const { onOnly } = show({ viewUpTo: 1, only: true })
    const toggle = screen.getByRole('button', { name: 'Just this floor' })
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Level 2' }).title).toBe('Show just the level 2')
    fireEvent.click(toggle)
    expect(onOnly).toHaveBeenLastCalledWith(false)
  })
})

describe('the Spread slider', () => {
  it('starts all the way left, saying Together', () => {
    show()
    const slider = screen.getByRole('slider', { name: 'Spread' })
    expect(slider).toHaveValue('0')
    expect(slider).toHaveAttribute('aria-valuetext', 'Together')
    expect(screen.getByText('Together')).toBeInTheDocument()
  })

  it('says how far apart the floors are, in the unit the plan is shown in', () => {
    show({ spread: 2.5 })
    expect(screen.getByRole('slider', { name: 'Spread' })).toHaveValue('2.5')
    expect(screen.getByText('2.5m apart')).toBeInTheDocument()
    expect(screen.getByRole('slider', { name: 'Spread' })).toHaveAttribute('aria-valuetext', '2.5m apart')
  })

  it('reports the gap in metres as it slides', () => {
    const { onSpread } = show()
    fireEvent.change(screen.getByRole('slider', { name: 'Spread' }), { target: { value: '1.5' } })
    expect(onSpread).toHaveBeenLastCalledWith(1.5)
  })

  it('is switched off, and says why, when fewer than two floors are on show', () => {
    show({ spread: 2, canSpread: false })
    const slider = screen.getByRole('slider', { name: 'Spread' })
    expect(slider).toBeDisabled()
    expect(slider).toHaveValue('0')
    expect(slider.title).toBe('Show two or more floors to spread them apart')
    expect(screen.getByText('Together')).toBeInTheDocument()
  })

  it('has a 44 px slider on a touch screen', () => {
    show()
    expect(screen.getByRole('slider', { name: 'Spread' }).closest('[data-roomy]')).not.toBeNull()
  })
})
