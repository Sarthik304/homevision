// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import Modal from './Modal'
import { getColors } from '../../theme'

const color = getColors(false)

describe('Modal', () => {
  it('closes on Escape', () => {
    const onClose = vi.fn()
    render(
      <Modal title="Test" onClose={onClose} color={color}>
        <div>content</div>
      </Modal>
    )

    fireEvent.keyDown(window, { key: 'Escape' })

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('closes on backdrop click but not on a click inside the card', () => {
    const onClose = vi.fn()
    render(
      <Modal title="Test" onClose={onClose} color={color}>
        <div>content</div>
      </Modal>
    )

    fireEvent.click(screen.getByText('content'))
    expect(onClose).not.toHaveBeenCalled()

    fireEvent.click(screen.getByText('Test').closest('div[style*="position: fixed"]'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('does not let Escape reach other window-level Escape handlers (e.g. FloorPlanEditor deselect-all)', () => {
    // mirrors how FloorPlanEditor/HouseViewer register their own Escape handlers: a plain
    // bubble-phase window listener, mounted before the modal ever opens
    const otherHandler = vi.fn()
    window.addEventListener('keydown', otherHandler)

    const onClose = vi.fn()
    render(
      <Modal title="Test" onClose={onClose} color={color}>
        <div>content</div>
      </Modal>
    )
    fireEvent.keyDown(window, { key: 'Escape' })

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(otherHandler).not.toHaveBeenCalled()

    window.removeEventListener('keydown', otherHandler)
  })

  it('removes its keydown listener on unmount', () => {
    const onClose = vi.fn()
    const { unmount } = render(
      <Modal title="Test" onClose={onClose} color={color}>
        <div>content</div>
      </Modal>
    )

    unmount()
    fireEvent.keyDown(window, { key: 'Escape' })

    expect(onClose).not.toHaveBeenCalled()
  })
})

describe('Modal for keyboard and screen reader users', () => {
  const open = (extra = null) =>
    render(
      <>
        <button>Opener</button>
        <Modal title="Share this plan" onClose={() => {}} color={color}>
          {extra}
          <button>First</button>
          <button>Last</button>
        </Modal>
      </>
    )

  it('is a labelled dialog that says the page behind it is out of reach', () => {
    open()
    const dialog = screen.getByRole('dialog', { name: 'Share this plan' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
  })

  it('takes focus when it opens, and gives it back to what had it when it closes', () => {
    const view = render(<button>Opener</button>)
    screen.getByText('Opener').focus()
    expect(document.activeElement).toBe(screen.getByText('Opener'))

    view.rerender(
      <>
        <button>Opener</button>
        <Modal title="Share this plan" onClose={() => {}} color={color}><button>First</button></Modal>
      </>
    )
    expect(document.activeElement).toBe(screen.getByRole('dialog'))

    view.rerender(<button>Opener</button>)
    expect(document.activeElement).toBe(screen.getByText('Opener'))
  })

  it('leaves focus alone when a field inside has already taken it, and still gives it back to the opener afterwards', () => {
    const view = render(<button>Opener</button>)
    screen.getByText('Opener').focus()
    view.rerender(
      <>
        <button>Opener</button>
        <Modal title="Open design" onClose={() => {}} color={color}><input aria-label="Design link" autoFocus /></Modal>
      </>
    )
    expect(document.activeElement).toBe(screen.getByLabelText('Design link'))

    view.rerender(<button>Opener</button>)
    expect(document.activeElement).toBe(screen.getByText('Opener'))
  })

  it('keeps Tab and Shift+Tab going round inside the dialog', () => {
    open()
    const close = screen.getByRole('button', { name: 'Close' })
    const last = screen.getByRole('button', { name: 'Last' })

    last.focus()
    fireEvent.keyDown(last, { key: 'Tab' })
    expect(document.activeElement).toBe(close) // from the last control round to the first

    fireEvent.keyDown(close, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(last) // and back the other way

    screen.getByRole('dialog').focus()
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(last)
  })
})
