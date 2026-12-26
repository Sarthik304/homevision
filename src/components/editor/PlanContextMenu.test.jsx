// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import PlanContextMenu from './PlanContextMenu'
import { getColors } from '../../theme'

const color = getColors(false)

function setup(overrides = {}) {
  const run = { rename: vi.fn(), lock: vi.fn(), delete: vi.fn() }
  const menu = {
    x: 100,
    y: 120,
    title: 'Living Room',
    items: [
      { key: 'rename', label: 'Rename…', run: run.rename },
      { key: 'lock', label: 'Lock this room', keys: 'L', run: run.lock },
      { key: 'delete', label: 'Delete this room…', danger: true, disabled: 'Unlock it first', run: run.delete },
    ],
    ...overrides,
  }
  const onClose = vi.fn()
  const view = render(
    <>
      <button>behind</button>
      <PlanContextMenu menu={menu} color={color} onClose={onClose} />
    </>,
  )
  return { run, onClose, ...view }
}

beforeEach(() => {
  document.body.innerHTML = ''
})

describe('the right-click menu on the plan', () => {
  it('is a menu named for what it is about, with a row for each choice and the title above them', () => {
    setup()
    const menu = screen.getByRole('menu', { name: 'Actions for Living Room' })
    expect(menu).toHaveAttribute('data-context-menu', 'true')
    expect(screen.getAllByRole('menuitem').map((r) => r.textContent)).toEqual(['Rename…', 'Lock this roomL', 'Delete this room…Unlock it first'])
    expect(screen.getByText('Living Room')).toBeInTheDocument()
  })

  it('gives the focus to the first row, so the keyboard can use it straight away', () => {
    setup()
    expect(screen.getByRole('menuitem', { name: 'Rename…' })).toHaveFocus()
  })

  it('opens where the mouse was', () => {
    setup()
    const style = screen.getByRole('menu').style
    expect(style.position).toBe('fixed')
    expect(style.left).toBe('100px')
    expect(style.top).toBe('120px')
  })

  it('moves with the arrow keys, round the ends, and skips the greyed-out row', () => {
    setup()
    const menu = screen.getByRole('menu')
    const rename = screen.getByRole('menuitem', { name: 'Rename…' })
    const lock = screen.getByRole('menuitem', { name: /Lock this room/ })
    fireEvent.keyDown(rename, { key: 'ArrowDown' })
    expect(lock).toHaveFocus()
    fireEvent.keyDown(lock, { key: 'ArrowDown' })
    expect(rename).toHaveFocus() // (the last row is greyed out, so it goes round to the first)
    fireEvent.keyDown(rename, { key: 'ArrowUp' })
    expect(lock).toHaveFocus()
    fireEvent.keyDown(menu, { key: 'Home' })
    expect(rename).toHaveFocus()
    fireEvent.keyDown(menu, { key: 'End' })
    expect(lock).toHaveFocus()
  })

  it('does the choice that is clicked, closes, and gives the focus back to what had it', () => {
    const before = document.createElement('button')
    document.body.append(before)
    before.focus()
    const { run, onClose } = setup()
    fireEvent.click(screen.getByRole('menuitem', { name: /Lock this room/ }))
    expect(run.lock).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(before).toHaveFocus()
  })

  it('does nothing when a greyed-out row is clicked, and says why on the row', () => {
    const { run, onClose } = setup()
    const row = screen.getByRole('menuitem', { name: /Delete this room/ })
    expect(row).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByText('Unlock it first')).toBeInTheDocument()
    fireEvent.click(row)
    expect(run.delete).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('closes on Escape without letting the plan behind it hear the key', () => {
    const { onClose } = setup()
    const behind = vi.fn()
    window.addEventListener('keydown', behind)
    fireEvent.keyDown(screen.getByRole('menuitem', { name: 'Rename…' }), { key: 'Escape' })
    window.removeEventListener('keydown', behind)
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(behind).not.toHaveBeenCalled()
  })

  it('closes on a press anywhere else, but not on a press inside it', () => {
    const { onClose } = setup()
    fireEvent.pointerDown(screen.getByRole('menuitem', { name: 'Rename…' }))
    expect(onClose).not.toHaveBeenCalled()
    fireEvent.pointerDown(screen.getByText('behind'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('closes on Tab, on scrolling and on the window changing size', () => {
    const { onClose, unmount } = setup()
    fireEvent.keyDown(screen.getByRole('menuitem', { name: 'Rename…' }), { key: 'Tab' })
    expect(onClose).toHaveBeenCalledTimes(1)
    fireEvent.wheel(window)
    expect(onClose).toHaveBeenCalledTimes(2)
    fireEvent(window, new Event('resize'))
    expect(onClose).toHaveBeenCalledTimes(3)
    unmount()
  })

  it('does not close on its own right-click, so the browser menu does not open on top of it', () => {
    const { onClose } = setup()
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    screen.getByRole('menu').dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('has a plain name when there is no title', () => {
    setup({ title: '' })
    expect(screen.getByRole('menu', { name: 'Actions' })).toBeInTheDocument()
  })
})
