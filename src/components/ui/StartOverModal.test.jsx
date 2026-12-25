// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import StartOverModal from './StartOverModal'
import { getColors } from '../../theme'

const color = getColors(false)

describe('StartOverModal', () => {
  const show = (props = {}) => render(<StartOverModal onClose={() => {}} onSample={() => {}} onBlank={() => {}} color={color} {...props} />)

  it('offers a blank plan and the sample home, and says saved designs are safe', () => {
    show()
    expect(screen.getByRole('button', { name: /A blank plan/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /The sample home/ })).toBeInTheDocument()
    expect(screen.getByText(/Designs saved to your account are not touched/)).toBeInTheDocument()
  })

  it('starts the choice that is tapped, and only that one', () => {
    const onBlank = vi.fn()
    const onSample = vi.fn()
    show({ onBlank, onSample })
    fireEvent.click(screen.getByRole('button', { name: /A blank plan/ }))
    expect(onBlank).toHaveBeenCalledTimes(1)
    expect(onSample).not.toHaveBeenCalled()
  })

  it('can be cancelled', () => {
    const onClose = vi.fn()
    show({ onClose })
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalled()
  })
})
