// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import FurnishCard from './FurnishCard'
import useHouseStore from '../../store/useHouseStore'
import useToastStore from '../../store/useToastStore'
import { twoRoomState } from '../../test/fixtureRooms'
import { getColors } from '../../theme'

const color = getColors(false)
const initialState = useHouseStore.getState()
const room = (id = 2) => useHouseStore.getState().rooms.find((r) => r.id === id)
const show = (id = 2) => render(<FurnishCard room={room(id)} color={color} />)
const dialog = () => screen.getByRole('dialog')

beforeEach(() => {
  localStorage.clear()
  useHouseStore.setState({ ...initialState, ...twoRoomState() }, true)
  useHouseStore.getState().loadRooms(useHouseStore.getState().rooms)
  useToastStore.getState().clear()
})
afterEach(cleanup)

describe('FurnishCard', () => {
  it('offers Auto-furnish and Add a set for a room that can be furnished, and opens nothing by itself', () => {
    show()
    expect(screen.getByRole('button', { name: 'Auto-furnish this room' })).toBeEnabled()
    expect(screen.getByRole('button', { name: '+ Add a set' })).toBeEnabled()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(room().furniture).toEqual([])
  })

  it('shows where the set would go, and adds nothing until the button is pressed', () => {
    show()
    fireEvent.click(screen.getByRole('button', { name: 'Auto-furnish this room' }))
    const d = within(dialog())
    expect(d.getByText(/Nothing is added until you press the button/)).toBeInTheDocument()
    expect(d.getByRole('img', { name: /Plan of Bedroom with \d+ new pieces?: / })).toBeInTheDocument()
    expect(d.getByRole('button', { name: /^Add \d+ pieces?$/ })).toBeEnabled()
    expect(d.queryByRole('status')).toBeNull() // (an empty room needs no warning)
    expect(room().furniture).toEqual([])
  })

  it('adds the whole set in one step, closes, and says how to take it back', () => {
    show()
    fireEvent.click(screen.getByRole('button', { name: 'Auto-furnish this room' }))
    const add = within(dialog()).getByRole('button', { name: /^Add \d+ pieces?$/ })
    const n = Number(add.textContent.match(/\d+/)[0])
    fireEvent.click(add)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(room().furniture).toHaveLength(n)
    expect(useToastStore.getState().toast.message).toBe(`Added ${n} pieces. Undo to take them back.`)
    useHouseStore.getState().undo()
    expect(room().furniture).toEqual([])
  })

  it('adds nothing at all when cancelled, closed with Escape, or shut from outside', () => {
    show()
    fireEvent.click(screen.getByRole('button', { name: 'Auto-furnish this room' }))
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '+ Add a set' }))
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(room().furniture).toEqual([])
    expect(useToastStore.getState().toast).toBeNull()
  })

  it('offers other arrangements, and adds the one on show', () => {
    show()
    fireEvent.click(screen.getByRole('button', { name: 'Auto-furnish this room' }))
    const another = within(dialog()).queryByRole('button', { name: /^Try another arrangement \(1 of \d+\)$/ })
    expect(another).not.toBeNull() // (a 10 m square room has more than one way to be furnished)
    fireEvent.click(another)
    expect(within(dialog()).getByRole('button', { name: /^Try another arrangement \(2 of \d+\)$/ })).toBeInTheDocument()
    const shown = within(dialog()).getByRole('img').getAttribute('aria-label')
    fireEvent.click(within(dialog()).getByRole('button', { name: /^Add \d+ pieces?$/ }))
    const labels = room().furniture.map((f) => f.label)
    expect(shown).toContain(labels.join(', '))
  })

  it('warns before adding to a furnished room, and moves and removes nothing that is there', () => {
    useHouseStore.getState().addFurniture(2, { type: 'chair', label: 'Chair', width: 0.5, depth: 0.5, height: 0.9, color: '#606c38' })
    const before = room().furniture
    show()
    fireEvent.click(screen.getByRole('button', { name: 'Auto-furnish this room' }))
    expect(within(dialog()).getByRole('status')).toHaveTextContent('This room already has 1 piece. The new ones are fitted around them. Nothing you placed is moved or taken out.')
    fireEvent.click(within(dialog()).getByRole('button', { name: /^Add \d+ pieces?$/ }))
    expect(room().furniture.slice(0, 1)).toEqual(before)
    expect(room().furniture.length).toBeGreaterThan(1)
  })

  it('lets a set be chosen by name, with the sets for this room first, and a colour style', () => {
    show()
    fireEvent.click(screen.getByRole('button', { name: '+ Add a set' }))
    const set = within(dialog()).getByLabelText('Set of furniture')
    expect(within(set).getByRole('group', { name: 'For this room' })).toBeInTheDocument()
    expect(within(set).getByRole('option', { name: 'Compact bedroom' })).toBeInTheDocument()
    expect(within(set).getByRole('option', { name: 'Family living room' })).toBeInTheDocument()
    fireEvent.change(set, { target: { value: 'family-living-room' } })
    fireEvent.change(within(dialog()).getByLabelText('Colours'), { target: { value: 'modern' } })
    fireEvent.click(within(dialog()).getByRole('button', { name: /^Add \d+ pieces?$/ }))
    const pieces = room().furniture
    expect(pieces.some((p) => p.type === 'sofa')).toBe(true)
    expect(new Set(pieces.map((p) => p.color)).size).toBeGreaterThan(1)
    expect(useToastStore.getState().toast.message).toMatch(/^Added \d+ pieces\. Undo to take them back\.$/)
  })

  it('says plainly when a set will not fit, and offers no button that would add it', () => {
    useHouseStore.getState().updateRoom(2, { width: 1.5, height: 1.5 })
    show()
    fireEvent.click(screen.getByRole('button', { name: '+ Add a set' }))
    fireEvent.change(within(dialog()).getByLabelText('Set of furniture'), { target: { value: 'family-living-room' } })
    expect(within(dialog()).getByRole('status')).toHaveTextContent(/Try a smaller set from the list/)
    expect(within(dialog()).getByRole('button', { name: 'Add' })).toBeDisabled()
    fireEvent.change(within(dialog()).getByLabelText('Set of furniture'), { target: { value: 'compact-bedroom' } }) // (a set with nothing smaller: no smaller set is suggested)
    expect(within(dialog()).getByRole('status')).toHaveTextContent('Add pieces one at a time from the furniture list instead.')
    expect(within(dialog()).getByRole('status')).not.toHaveTextContent(/smaller set/)
    expect(room().furniture).toEqual([])
  })

  it('starts "Add a set" with nothing chosen for a room that is not named for a use, and Auto-furnish says why it cannot help', () => {
    useHouseStore.getState().updateRoom(2, { name: 'Room 7' })
    show()
    expect(screen.getByRole('button', { name: 'Auto-furnish this room' })).toBeDisabled()
    expect(screen.getByText(/Name the room Bedroom, Living Room, Kitchen/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '+ Add a set' }))
    expect(within(dialog()).getByText(/Choose a set above/)).toBeInTheDocument()
    expect(within(dialog()).getByRole('button', { name: 'Add' })).toBeDisabled()
    fireEvent.change(within(dialog()).getByLabelText('Set of furniture'), { target: { value: 'compact-bedroom' } })
    fireEvent.click(within(dialog()).getByRole('button', { name: /^Add \d+ pieces?$/ }))
    expect(room().furniture.length).toBeGreaterThan(0)
  })

  it('does not guess for a store or passage room', () => {
    useHouseStore.getState().updateRoom(2, { name: 'Store' })
    show()
    expect(screen.getByRole('button', { name: 'Auto-furnish this room' })).toBeDisabled()
    expect(screen.getByText('Nothing is suggested for a store, passage or utility room.')).toBeInTheDocument()
  })

  it('offers nothing for a locked room, and says it is left as it is', () => {
    useHouseStore.getState().setRoomLocked(2, true)
    show()
    expect(screen.getByText('This room is locked, so it is left as it is. Unlock it to furnish it.')).toBeInTheDocument()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('offers nothing for a four-sided room, and says so plainly', () => {
    const quad = { ...room(), shape: 'quad', width: 4, height: 4, corners: { tl: { x: 0, y: 0 }, tr: { x: 4, y: 0.5 }, br: { x: 4, y: 4 }, bl: { x: 0, y: 3.5 } } }
    render(<FurnishCard room={quad} color={color} />)
    expect(screen.getByText(/Auto-furnish works for rectangular and L-shaped rooms/)).toBeInTheDocument()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('has buttons that can be pressed with a finger', () => {
    const { container } = show()
    expect(container.firstChild).toHaveAttribute('data-roomy')
    fireEvent.click(screen.getByRole('button', { name: '+ Add a set' }))
    for (const button of within(dialog()).getAllByRole('button')) expect(button.style.minHeight).toBe('44px')
  })
})
