// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import Tooltip from './Tooltip'
import { getColors } from '../../theme'

const color = getColors(false)

describe('a tooltip', () => {
  it('wraps the button without changing it, and carries the label and the shortcut', () => {
    const { container } = render(
      <Tooltip text="Undo" keys="Ctrl/Cmd + Z" side="bottom" color={color}>
        <button aria-label="Undo">↶</button>
      </Tooltip>
    )
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument()
    const bubble = container.querySelector('.hv-tip-bubble')
    expect(bubble).toHaveTextContent('Undo')
    expect(bubble.querySelector('kbd')).toHaveTextContent('Ctrl/Cmd + Z')
    expect(container.querySelector('.hv-tip')).toHaveAttribute('data-side', 'bottom')
  })

  it('is hidden from a screen reader, which hears the button’s own name instead', () => {
    const { container } = render(
      <Tooltip text="Zoom in" color={color}>
        <button aria-label="Zoom in">+</button>
      </Tooltip>
    )
    expect(container.querySelector('.hv-tip-bubble')).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelector('kbd')).toBeNull()
  })

  it('puts nothing round a button with nothing to say', () => {
    const { container } = render(
      <Tooltip text="" color={color}>
        <button>x</button>
      </Tooltip>
    )
    expect(container.querySelector('.hv-tip')).toBeNull()
    expect(screen.getByRole('button', { name: 'x' })).toBeInTheDocument()
  })
})
