// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import ShortcutsHelp from './ShortcutsHelp'
import useHouseStore from '../../store/useHouseStore'
import useGridStore from '../../store/useGridStore'
import useShortcutsHelp from '../../store/useShortcutsHelp'
import { getColors } from '../../theme'

const color = getColors(false)

beforeEach(() => {
  useShortcutsHelp.getState().hide()
  useGridStore.setState({ on: false, step: 'medium' })
  useHouseStore.setState({ unit: 'ft' })
})

describe('the keyboard shortcuts panel', () => {
  it('is not there until it is asked for', () => {
    render(<ShortcutsHelp color={color} />)
    expect(screen.queryByText('Keyboard shortcuts')).not.toBeInTheDocument()
  })

  it('opens from the store, lists the arrow keys, Tab, Undo and the help key, and says how far an arrow goes', () => {
    render(<ShortcutsHelp color={color} />)
    act(() => useShortcutsHelp.getState().show())
    expect(screen.getByText('Keyboard shortcuts')).toBeInTheDocument()
    expect(screen.getByText('Move it 1 in')).toBeInTheDocument()
    expect(screen.getByText('Move it further: 6 in')).toBeInTheDocument()
    expect(screen.getByText('Select the next room, or the one before (click the plan first)')).toBeInTheDocument()
    expect(screen.getByText('Undo')).toBeInTheDocument()
    expect(screen.getByText('Show or hide this list')).toBeInTheDocument()
  })

  it('counts in centimetres on a plan in metres, and in grid steps while the grid is on', () => {
    useHouseStore.setState({ unit: 'm' })
    useGridStore.setState({ on: true, step: 'medium' })
    render(<ShortcutsHelp color={color} />)
    act(() => useShortcutsHelp.getState().show())
    expect(screen.getByText('Move it 5 cm (one grid step)')).toBeInTheDocument()
    expect(screen.getByText('Move it further: 25 cm')).toBeInTheDocument()
    expect(screen.getByText(/moves from one grid line to the next/)).toBeInTheDocument()
  })

  it('closes with Escape and with the ×', () => {
    render(<ShortcutsHelp color={color} />)
    act(() => useShortcutsHelp.getState().show())
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(useShortcutsHelp.getState().open).toBe(false)
    act(() => useShortcutsHelp.getState().show())
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(useShortcutsHelp.getState().open).toBe(false)
  })
})
