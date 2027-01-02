// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import Sidebar from './Sidebar'
import useHouseStore from '../../store/useHouseStore'
import { resetTwoRoomHouse } from '../../test/houseHarness'
import { openAllSections } from '../../test/openSections'

// the Stairs part of the side panel: the stairs outside the house, and how a stair looks (the two-room house: Living Room, with Bedroom flush on its right)
const store = () => useHouseStore.getState()
const stairsOf = (id) => store().rooms.find((r) => r.id === id).stairs ?? []

beforeEach(() => {
  localStorage.clear()
  openAllSections(['copy-flip']) // (it has a live status line of its own: these tests look for the one they cause)
  resetTwoRoomHouse()
  store().selectRoom(1)
})

describe('stairs outside, in the side panel', () => {
  it('has an Add stairs outside button beside Add stairs, with no explanation under it', () => {
    render(<Sidebar />)
    expect(screen.getByRole('button', { name: '+ Add stairs' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '+ Add stairs outside' })).toBeInTheDocument()
    expect(screen.queryByText(/A stair outside climbs to the floor above along the wall/)).not.toBeInTheDocument()
  })

  it('adds a stair outside on the side picked, climbing toward the house, and lists it as outside', () => {
    render(<Sidebar />)
    fireEvent.change(screen.getByLabelText('Side of the room for stairs outside'), { target: { value: 'bottom' } })
    fireEvent.click(screen.getByRole('button', { name: '+ Add stairs outside' }))
    expect(stairsOf(1)).toHaveLength(1)
    expect(stairsOf(1)[0]).toMatchObject({ direction: 'n', finish: 'concrete' })
    expect(screen.getByRole('status')).toHaveTextContent('Added stairs outside Living Room, along its bottom side.')
    expect(screen.getByText('Stairs (outside)')).toBeInTheDocument()
    expect(screen.getByLabelText('Stair material')).toHaveValue('concrete') // (it starts with the outside look, and it can be changed)
  })

  it('says when nothing fits and adds nothing', () => {
    render(<Sidebar />)
    fireEvent.change(screen.getByLabelText('Side of the room for stairs outside'), { target: { value: 'right' } }) // (Bedroom is flush against it)
    fireEvent.click(screen.getByRole('button', { name: '+ Add stairs outside' }))
    expect(stairsOf(1)).toHaveLength(0)
    expect(screen.getByRole('status')).toHaveTextContent(/no free space along the right-hand side/)
  })

  it('forgets the message when another room is picked', () => {
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: '+ Add stairs outside' }))
    expect(screen.getByRole('status')).toBeInTheDocument()
    act(() => store().selectRoom(2))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('is one undo step', () => {
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: '+ Add stairs outside' }))
    store().undo()
    expect(stairsOf(2)).toHaveLength(0)
    expect(stairsOf(1)).toHaveLength(0)
  })
})

describe('how a stair looks, in the side panel', () => {
  it('has the three choices for each stair, and changes the stair', () => {
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: '+ Add stairs' }))
    expect(screen.getByLabelText('Stair material')).toHaveValue('wood')
    fireEvent.change(screen.getByLabelText('Stair material'), { target: { value: 'steel' } })
    fireEvent.change(screen.getByLabelText('Stair railing'), { target: { value: 'glass' } })
    fireEvent.change(screen.getByLabelText('Stair steps'), { target: { value: 'open' } })
    expect(stairsOf(1)[0]).toMatchObject({ finish: 'steel', rail: 'glass', risers: 'open' })
    fireEvent.change(screen.getByLabelText('Stair material'), { target: { value: 'wood' } })
    expect('finish' in stairsOf(1)[0]).toBe(false) // (the usual look is not written down)
  })

  it('has them for each stair of a room that has two', () => {
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: '+ Add stairs' }))
    fireEvent.click(screen.getByRole('button', { name: '+ Add stairs' }))
    expect(screen.getAllByLabelText('Stair material')).toHaveLength(2)
    expect(screen.getAllByLabelText('Stair railing')).toHaveLength(2)
    expect(screen.getAllByLabelText('Stair steps')).toHaveLength(2)
  })
})
