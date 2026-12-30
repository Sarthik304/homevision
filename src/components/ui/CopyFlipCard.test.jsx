// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import CopyFlipCard from './CopyFlipCard'
import Sidebar from './Sidebar'
import useHouseStore from '../../store/useHouseStore'
import { resetTwoRoomHouse } from '../../test/houseHarness'
import { getColors } from '../../theme'

const store = () => useHouseStore.getState()
const color = getColors(false)
const sectionHeader = { fontSize: 11, fontWeight: 700 }

const renderCard = () => render(<CopyFlipCard color={color} sectionHeader={sectionHeader} />)
const open = () => fireEvent.click(screen.getByRole('button', { name: 'Copy and flip' }))
const status = () => screen.getByRole('status')
const preview = () => screen.getByText(/^(\d+ (copy|copies)|Cannot mirror)/)

beforeEach(() => {
  localStorage.clear()
  resetTwoRoomHouse()
})

describe('the Copy and flip card', () => {
  it('is a heading that opens it (folded to start with, so the panel stays short), and it is in the side panel', () => {
    renderCard()
    const heading = screen.getByRole('button', { name: 'Copy and flip' })
    expect(heading).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('button', { name: 'Make copies' })).not.toBeInTheDocument()
    fireEvent.click(heading)
    expect(heading).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('button', { name: 'Make copies' })).toBeInTheDocument()
  })

  it('is part of the side panel', () => {
    render(<Sidebar />)
    expect(screen.getByRole('button', { name: 'Copy and flip' })).toBeInTheDocument()
  })

  describe('what to work on', () => {
    it('offers the selected rooms, this floor and the whole plan, and starts with the picked rooms when there are some', () => {
      store().selectRoom(1)
      renderCard()
      open()
      const group = screen.getByRole('group', { name: 'What to work on' })
      expect(within(group).getAllByRole('button').map((b) => b.textContent)).toEqual(['Selected rooms', 'This floor', 'Whole plan'])
      expect(within(group).getByRole('button', { name: 'Selected rooms' })).toHaveAttribute('aria-pressed', 'true')
      expect(screen.getByText('"Living Room" is picked.')).toBeInTheDocument()
    })

    it('starts with the whole plan when nothing is picked and there is one floor, and this floor when there are several', () => {
      const first = renderCard()
      open()
      expect(screen.getByRole('button', { name: 'Whole plan' })).toHaveAttribute('aria-pressed', 'true')
      first.unmount()
      store().updateRoom(2, { level: 1 })
      renderCard() // (it stays open: the heading remembers that)
      expect(screen.getByRole('button', { name: 'This floor' })).toHaveAttribute('aria-pressed', 'true')
    })

    it('changes the line under the buttons as the choice changes, and keeps the choice made when the selection changes', () => {
      store().selectRoom(1)
      renderCard()
      open()
      fireEvent.click(screen.getByRole('button', { name: 'Whole plan' }))
      expect(screen.getByText('2 rooms on 1 floor. Flipping the whole plan flips its plot and north arrow too.')).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'This floor' }))
      expect(screen.getByText('2 rooms on the ground floor.')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'This floor' })).toHaveAttribute('aria-pressed', 'true')
    })

    it('says to pick a room, and switches the buttons off, when "selected rooms" is chosen and none is picked', () => {
      renderCard()
      open()
      fireEvent.click(screen.getByRole('button', { name: 'Selected rooms' }))
      expect(screen.getByText(/^Pick a room first/)).toBeInTheDocument()
      ;['Flip left-right', 'Flip top-bottom', 'Make copies'].forEach((name) => expect(screen.getByRole('button', { name })).toBeDisabled())
    })
  })

  describe('flip', () => {
    it('flips the rooms it is told to, and writes what it did in the status line', () => {
      store().setSelectedRoomIds([1, 2])
      renderCard()
      open()
      fireEvent.click(screen.getByRole('button', { name: 'Flip left-right' }))
      expect([store().rooms[0].x, store().rooms[1].x]).toEqual([10, 0])
      expect(status()).toHaveTextContent('Flipped the 2 selected rooms left to right. One undo takes it back.')
      fireEvent.click(screen.getByRole('button', { name: 'Flip top-bottom' }))
      expect(status()).toHaveTextContent('Flipped the 2 selected rooms top to bottom.')
    })

    it('calls the store action with the scope and the way chosen', () => {
      const flipSelection = vi.fn(() => ({ ok: true, message: 'Done.' }))
      useHouseStore.setState({ flipSelection })
      store().selectRoom(1)
      renderCard()
      open()
      fireEvent.click(screen.getByRole('button', { name: 'Whole plan' }))
      fireEvent.click(screen.getByRole('button', { name: 'Flip top-bottom' }))
      expect(flipSelection).toHaveBeenCalledWith('plan', 'y')
      expect(status()).toHaveTextContent('Done.')
    })

    it('says why in plain words when it cannot (a locked room), and changes nothing', () => {
      store().setRoomLocked(1, true)
      store().selectRoom(1)
      renderCard()
      open()
      const before = store().rooms
      fireEvent.click(screen.getByRole('button', { name: 'Flip left-right' }))
      expect(status()).toHaveTextContent('"Living Room" is locked, so it cannot be flipped. Unlock it first.')
      expect(store().rooms).toBe(before)
    })

    it('flips an L-shaped room like any other: no warning about it, and the room is the mirror image', () => {
      store().updateRoom(2, { shape: 'L', notchWidth: 4, notchHeight: 3, rotation: 0 })
      store().selectRoom(2)
      renderCard()
      open()
      const before = store().rooms.find((r) => r.id === 2)
      fireEvent.click(screen.getByRole('button', { name: 'Flip left-right' }))
      expect(status()).toHaveTextContent('Flipped "Bedroom" left to right. One undo takes it back.')
      expect(status()).not.toHaveTextContent(/cannot be flipped/)
      const after = store().rooms.find((r) => r.id === 2)
      expect([after.width, after.height, after.notchWidth, after.notchHeight]).toEqual([before.height, before.width, before.notchHeight, before.notchWidth])
    })

    it('says an L-shaped room that has lost the size of its corner cannot be flipped, and names it', () => {
      store().updateRoom(2, { shape: 'L', notchWidth: undefined, notchHeight: undefined })
      renderCard()
      open()
      fireEvent.click(screen.getByRole('button', { name: 'Flip left-right' }))
      expect(status()).toHaveTextContent("The L-shaped room 'Bedroom' has no size for its corner, so it cannot be flipped.")
    })
  })

  describe('make copies', () => {
    beforeEach(() => store().selectRoom(1))

    it('says what it will make in one line, and the line follows every choice', () => {
      renderCard()
      open()
      expect(preview()).toHaveTextContent('1 copy, the same way round, side by side to the right, touching.')
      fireEvent.change(screen.getByRole('spinbutton', { name: 'Number of copies' }), { target: { value: '3' } })
      fireEvent.click(screen.getByLabelText('Mirror each copy'))
      expect(preview()).toHaveTextContent('3 copies, each a mirror image of the one before, side by side to the right, touching.')
      fireEvent.click(screen.getByRole('button', { name: 'Left' }))
      expect(preview()).toHaveTextContent('side by side to the left')
      fireEvent.click(screen.getByRole('button', { name: 'Above' }))
      expect(preview()).toHaveTextContent('side by side above')
      fireEvent.change(screen.getByRole('spinbutton', { name: 'Gap between the copies in metres' }), { target: { value: '1.5' } })
      expect(preview()).toHaveTextContent('side by side above, 1.5 m apart.')
    })

    it('marks the side and says so to a screen reader (pressed)', () => {
      renderCard()
      open()
      const right = screen.getByRole('button', { name: 'Right' })
      expect(right).toHaveAttribute('aria-pressed', 'true')
      fireEvent.click(screen.getByRole('button', { name: 'Below' }))
      expect(right).toHaveAttribute('aria-pressed', 'false')
      expect(screen.getByRole('button', { name: 'Below' })).toHaveAttribute('aria-pressed', 'true')
    })

    it('makes the copies the line described, selects them, and says so in the status line', () => {
      renderCard()
      open()
      fireEvent.change(screen.getByRole('spinbutton', { name: 'Number of copies' }), { target: { value: '3' } })
      fireEvent.click(screen.getByLabelText('Mirror each copy'))
      fireEvent.click(screen.getByRole('button', { name: 'Make copies' }))
      expect(store().rooms).toHaveLength(5)
      expect(store().rooms.slice(2).map((r) => r.x)).toEqual([12, 24, 36])
      expect(store().selectedRoomIds).toHaveLength(3)
      expect(status()).toHaveTextContent('Made 3 copies, each a mirror image of the one before, side by side to the right. Some of the copies stand on top of rooms that are already there: move them where you want them. One undo takes them back.')
    })

    it('passes the choices to the store as they are, the gap in metres whatever the plan shows', () => {
      const copySelection = vi.fn(() => ({ ok: true, message: 'Done.' }))
      useHouseStore.setState({ copySelection, unit: 'ft' })
      renderCard()
      open()
      fireEvent.click(screen.getByRole('button', { name: 'Below' }))
      fireEvent.change(screen.getByRole('spinbutton', { name: 'Number of copies' }), { target: { value: '2' } })
      fireEvent.change(screen.getByRole('spinbutton', { name: 'Gap between the copies in feet' }), { target: { value: '10' } })
      fireEvent.click(screen.getByRole('button', { name: 'Make copies' }))
      expect(copySelection).toHaveBeenCalledTimes(1)
      const [scope, options] = copySelection.mock.calls[0]
      expect(scope).toBe('selected')
      expect(options).toMatchObject({ direction: 'down', count: 2, mirror: false, toLevel: null })
      expect(options.gap).toBeCloseTo(3.048, 6)
    })

    it('keeps the number of copies from 1 to 20 when it is left', () => {
      renderCard()
      open()
      const field = screen.getByRole('spinbutton', { name: 'Number of copies' })
      fireEvent.change(field, { target: { value: '99' } })
      expect(preview()).toHaveTextContent(/^20 copies/)
      fireEvent.blur(field)
      expect(field).toHaveValue(20)
      fireEvent.change(field, { target: { value: '0' } })
      fireEvent.blur(field)
      expect(field).toHaveValue(1)
      fireEvent.change(field, { target: { value: '' } })
      fireEvent.blur(field)
      expect(field).toHaveValue(1)
    })

    it('shows what a refusal says (a plan that would be too big) in the status line', () => {
      const many = Array.from({ length: 199 }, (_, i) => ({ ...store().rooms[0], id: `r${i}`, name: `R${i}` }))
      store().loadRooms(many)
      store().selectRoom('r0')
      renderCard()
      open()
      fireEvent.change(screen.getByRole('spinbutton', { name: 'Number of copies' }), { target: { value: '2' } })
      fireEvent.click(screen.getByRole('button', { name: 'Make copies' }))
      expect(status()).toHaveTextContent('A plan can hold up to 200 rooms, and this would make 201.')
      expect(store().rooms).toHaveLength(199)
    })

    it('forgets the last message when a choice changes, so it never describes something else', () => {
      renderCard()
      open()
      fireEvent.click(screen.getByRole('button', { name: 'Flip left-right' }))
      expect(status()).not.toBeEmptyDOMElement()
      fireEvent.click(screen.getByRole('button', { name: 'Below' }))
      expect(status()).toBeEmptyDOMElement()
    })

    it('offers to mirror an L-shaped room like any other: the line says what it will make and the button is on', () => {
      store().updateRoom(1, { shape: 'L', notchWidth: 4, notchHeight: 4 })
      renderCard()
      open()
      fireEvent.click(screen.getByLabelText('Mirror each copy'))
      expect(preview()).toHaveTextContent('1 copy, a mirror image, side by side to the right, touching.')
      expect(preview()).not.toHaveTextContent(/Cannot mirror/)
      expect(screen.getByRole('button', { name: 'Make copies' })).toBeEnabled()
    })

    it('does not offer to mirror an L-shaped room that has lost the size of its corner: it says so in place of the line, and the button is off', () => {
      store().updateRoom(1, { shape: 'L' })
      renderCard()
      open()
      fireEvent.click(screen.getByLabelText('Mirror each copy'))
      expect(preview()).toHaveTextContent("Cannot mirror: The L-shaped room 'Living Room' has no size for its corner, so it cannot be flipped.")
      expect(screen.getByRole('button', { name: 'Make copies' })).toBeDisabled()
      fireEvent.click(screen.getByLabelText('Mirror each copy'))
      expect(screen.getByRole('button', { name: 'Make copies' })).toBeEnabled()
    })
  })

  describe('copy to a floor', () => {
    beforeEach(() => store().selectRoom(1))
    const destinations = () => within(screen.getByRole('group', { name: 'Where the copies go' })).getAllByRole('button').map((b) => b.textContent)

    it('offers a new floor above when there is one floor, and does not offer another floor that is not there', () => {
      renderCard()
      open()
      expect(destinations()).toEqual(['Beside them', 'New floor above'])
    })

    it('makes the copy on a new floor, shows that floor, and says what it did', () => {
      renderCard()
      open()
      fireEvent.click(screen.getByRole('button', { name: 'New floor above' }))
      expect(preview()).toHaveTextContent('1 copy on a new floor above (Level 1), at the same place.')
      expect(screen.queryByRole('spinbutton', { name: 'Number of copies' })).not.toBeInTheDocument() // (one copy, where the rooms are)
      fireEvent.click(screen.getByRole('button', { name: 'Make copies' }))
      expect(status()).toHaveTextContent('Copied "Living Room" to a new floor, Level 1. One undo takes it back.')
      expect(store().activeLevel).toBe(1)
      expect(store().rooms[2].level).toBe(1)
    })

    it('lists the other floors to choose from when there are some, and copies to the one chosen', () => {
      store().copySelection('selected', { toLevel: 1 })
      store().setActiveLevel(0)
      store().selectRoom(2)
      renderCard()
      open()
      expect(destinations()).toEqual(['Beside them', 'Another floor', 'New floor above'])
      fireEvent.click(screen.getByRole('button', { name: 'Another floor' }))
      const select = screen.getByRole('combobox', { name: 'Copy to floor' })
      expect([...select.options].map((o) => o.textContent)).toEqual(['Level 1']) // (not the floor the room is on)
      fireEvent.click(screen.getByRole('button', { name: 'Make copies' }))
      expect(status()).toHaveTextContent('Copied "Bedroom" to Level 1.')
      expect(store().rooms.filter((r) => r.level === 1)).toHaveLength(2)
    })

    it('asks which way to mirror a copy on another floor, and says it in the line', () => {
      renderCard()
      open()
      fireEvent.click(screen.getByRole('button', { name: 'New floor above' }))
      fireEvent.click(screen.getByLabelText('Mirror the copy'))
      expect(preview()).toHaveTextContent('mirrored left to right')
      fireEvent.click(screen.getByRole('button', { name: 'Top-bottom' }))
      expect(preview()).toHaveTextContent('mirrored top to bottom')
    })

    it('has no floor to choose for the whole plan: it is copied beside itself', () => {
      store().copySelection('selected', { toLevel: 1 })
      renderCard()
      open()
      fireEvent.click(screen.getByRole('button', { name: 'Whole plan' }))
      expect(screen.queryByRole('group', { name: 'Where the copies go' })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Right' })).toBeInTheDocument()
    })

    it('does not offer a new floor when the house has as many as it can', () => {
      const tower = Array.from({ length: 6 }, (_, level) => ({ ...store().rooms[0], id: `f${level}`, name: `Flat ${level}`, ...(level > 0 ? { level } : {}) }))
      store().loadRooms(tower)
      store().selectRoom('f0')
      renderCard()
      open()
      expect(destinations()).toEqual(['Beside them', 'Another floor'])
    })
  })

  describe('on a small screen', () => {
    it('keeps every control in its own column, so nothing is wider than the panel (the grids share the width, and the choices have room to fit)', () => {
      store().selectRoom(1)
      renderCard()
      open()
      const groups = screen.getAllByRole('group')
      groups.forEach((group) => expect(group.style.gridTemplateColumns).toMatch(/minmax\(0, 1fr\)/))
      const wrapper = screen.getByRole('button', { name: 'Make copies' }).closest('[data-roomy]')
      expect(wrapper).not.toBeNull() // (the settings panel's 44 px touch targets apply to all of it)
    })
  })
})
