// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import Sidebar from './Sidebar'
import useHouseStore from '../../store/useHouseStore'
import { twoRoomState } from '../../test/fixtureRooms'
import { openAllSections } from '../../test/openSections'

const initialState = useHouseStore.getState()

beforeEach(() => {
  openAllSections()
  useHouseStore.setState({ ...initialState, ...twoRoomState() }, true)
})

describe('the room list for keyboard and screen reader users', () => {
  it('lists each room as a real button that says whether it is the chosen one', () => {
    render(<Sidebar />)
    const row = screen.getByRole('button', { name: 'Living Room' })
    expect(row.tagName).toBe('BUTTON')
    expect(row).toHaveAttribute('aria-pressed', 'false')

    fireEvent.click(row)

    expect(screen.getByRole('button', { name: 'Living Room' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Bedroom' })).toHaveAttribute('aria-pressed', 'false')
  })
})

describe('colour swatches say which colour they show', () => {
  beforeEach(() => {
    useHouseStore.getState().selectRoom(1)
    useHouseStore.getState().updateRoomColor(1, 'wallColor', '#8ecae6')
  })

  it('the wall colour button keeps its name and adds what the colour is as its description', () => {
    render(<Sidebar />)
    const swatch = screen.getByRole('button', { name: 'Wall colour: choose a colour' })
    expect(swatch).toHaveAccessibleDescription('Currently light blue (#8ecae6)')
  })

  it('follows the colour when it changes', () => {
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: 'Wall colour: choose a colour' }))
    act(() => useHouseStore.getState().updateRoomColor(1, 'wallColor', '#000000'))
    expect(screen.getByRole('button', { name: 'Wall colour: choose a colour' })).toHaveAccessibleDescription('Currently black (#000000)')
  })

  it('a wall of its own colour has a button for it, which opens and closes its picker', () => {
    render(<Sidebar />)
    const swatch = screen.getByRole('button', { name: 'Colour of the top wall' })
    expect(swatch).toHaveAttribute('aria-expanded', 'false')
    expect(swatch).toHaveAccessibleDescription(/^Currently .* \(#[0-9a-f]{6}\)$/)

    fireEvent.click(swatch)
    expect(screen.getByRole('button', { name: 'Colour of the top wall' })).toHaveAttribute('aria-expanded', 'true')

    fireEvent.click(screen.getByRole('button', { name: 'Colour of the top wall' }))
    expect(screen.getByRole('button', { name: 'Colour of the top wall' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('an interior wall has a button for its colour too', () => {
    useHouseStore.getState().addInteriorWall(1)
    render(<Sidebar />)
    const swatch = screen.getByRole('button', { name: 'Wall colour' })
    expect(swatch.tagName).toBe('BUTTON')
    expect(swatch).toHaveAttribute('aria-expanded', 'false')
    expect(swatch).toHaveAccessibleDescription(/^Currently /)
  })
})
