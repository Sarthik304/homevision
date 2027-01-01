// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import FurnitureCatalog from './FurnitureCatalog'
import { FURNITURE_PRESETS } from '../../constants/furniture'
import { FURNITURE_ROOMS } from '../../constants/furnitureRooms'
import { getColors } from '../../theme'
import usePeopleStore from '../../store/usePeopleStore'

afterEach(cleanup)

const color = getColors(false)
const show = (props) => render(<FurnitureCatalog presets={FURNITURE_PRESETS} onAdd={() => {}} color={color} unit="m" {...props} />)
const button = () => screen.getByRole('button', { name: 'Furniture' })
const open = () => fireEvent.click(button())
const box = () => screen.getByRole('searchbox', { name: 'Search furniture' })
const type = (text) => fireEvent.change(box(), { target: { value: text } })
const cards = () => screen.getAllByRole('button', { name: /^Add / })
const names = () => cards().map((b) => b.getAttribute('aria-label'))
const rowOf = (name) => screen.getByRole('button', { name: new RegExp(`^${name}, \\d+ pieces$`) })
const room = (name) => fireEvent.click(rowOf(name))
const opened = (name, props) => {
  const view = show(props)
  open()
  room(name)
  return view
}
const key = (target, name) => fireEvent.keyDown(target, { key: name })

describe('the Furniture button', () => {
  it('is all there is to begin with: no search box, no list, no pictures', () => {
    show()
    expect(button()).toHaveTextContent('Furniture')
    expect(button()).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('searchbox')).toBeNull()
    expect(screen.queryByRole('group')).toBeNull()
    expect(document.querySelector('[data-picker-preview]')).toBeNull()
    expect(document.getElementById(button().getAttribute('aria-controls'))).not.toBeVisible()
  })

  it('opens the list of rooms and closes it again, saying which it is and what it controls', () => {
    show()
    open()
    expect(button()).toHaveAttribute('aria-expanded', 'true')
    const panel = document.getElementById(button().getAttribute('aria-controls'))
    expect(panel).toBeVisible()
    expect(panel).toContainElement(box())
    expect(panel).toContainElement(screen.getByRole('group', { name: 'Rooms' }))
    open()
    expect(button()).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('searchbox')).toBeNull()
  })

  it('says what it is told to say: the side panel, whose part is headed Furniture, calls it Add furniture', () => {
    show({ label: 'Add furniture' })
    expect(screen.getByRole('button', { name: 'Add furniture' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('button', { name: 'Furniture' })).toBeNull()
  })

  it('asks for a 44 px target on a touch screen', () => {
    const { container } = show()
    expect(container.firstChild).toHaveAttribute('data-roomy')
    open()
    expect(container.firstChild).toContainElement(box())
  })
})

describe('the rooms', () => {
  it('lists the rooms, then the groups that are not rooms, then the custom item, each with its number of pieces', () => {
    show()
    open()
    const group = screen.getByRole('group', { name: 'Rooms' })
    const rows = within(group).getAllByRole('button')
    expect(rows.map((b) => b.getAttribute('aria-label').replace(/, \d+ pieces$/, ''))).toEqual([...FURNITURE_ROOMS.map((r) => r.name), 'Add Custom item'])
    expect(rows[0]).toHaveTextContent(/^Living room\d+$/)
    expect(within(group).getByRole('button', { name: 'Lights, fans & AC, 5 pieces' })).toHaveTextContent('5')
    expect(within(group).getByRole('button', { name: 'People for scale, 3 pieces' })).toHaveTextContent('3')
    expect(within(group).queryByRole('button', { name: 'Add Sofa' })).toBeNull() // (the pieces are one step further on)
  })

  it('shows the pieces of the room that is pressed, each with a picture, its name and its size', () => {
    opened('Bedroom', { unit: 'm' })
    const group = screen.getByRole('group', { name: 'Bedroom' })
    expect(within(group).getAllByRole('button')[0]).toHaveAccessibleName('Add Double bed')
    expect(within(group).getByRole('button', { name: 'Add Wardrobe' })).toHaveTextContent('1.2m × 0.6m')
    expect(within(group).getByRole('button', { name: 'Add Wardrobe' }).querySelector('[data-picker-preview]')).not.toBeNull()
    expect(screen.queryByRole('group', { name: 'Rooms' })).toBeNull()
    expect(within(group).queryByRole('button', { name: 'Add Fridge' })).toBeNull()
  })

  it('has a picture for every piece it shows', () => {
    opened('Living room')
    expect(document.querySelectorAll('[data-picker-preview]')).toHaveLength(cards().length)
  })

  it('lists a piece in every room it goes in', () => {
    const { unmount } = opened('Living room')
    expect(names()).toContain('Add Curtain')
    unmount()
    opened('Bedroom')
    expect(names()).toContain('Add Curtain')
  })

  it('goes back to the rooms with Back, and opens the room again from there', () => {
    opened('Kitchen')
    fireEvent.click(screen.getByRole('button', { name: 'Back to the rooms' }))
    expect(screen.getByRole('group', { name: 'Rooms' })).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Kitchen' })).toBeNull()
    room('Kitchen')
    expect(screen.getByRole('group', { name: 'Kitchen' })).toBeInTheDocument()
  })

  it('shows the size in the chosen unit, and says when a piece is fixed to the wall or the ceiling', () => {
    const { unmount } = opened('Lights, fans & AC', { unit: 'ft' })
    expect(screen.getByRole('button', { name: 'Add Split AC' })).toHaveTextContent('2.95ft × 0.82ft · On the wall')
    expect(screen.getByRole('button', { name: 'Add Ceiling fan' })).toHaveTextContent('On the ceiling')
    unmount()
    opened('Living room', { unit: 'ft' })
    expect(screen.getByRole('button', { name: 'Add Sofa' })).not.toHaveTextContent('On the')
  })

  it('puts the room that the piece is going into first and marks it, when the room is named after one', () => {
    show({ room: { name: 'Master bedroom', width: 4, height: 4 } })
    open()
    const rows = within(screen.getByRole('group', { name: 'Rooms' })).getAllByRole('button')
    expect(rows[0]).toHaveAccessibleName(/^Bedroom, \d+ pieces$/)
    expect(rows[0]).toHaveTextContent('This room')
    expect(screen.getAllByText('This room')).toHaveLength(1)
    expect(rows[1]).toHaveAccessibleName(/^Living room, /)
  })

  it('marks nothing when the room has a name that is no room of the list', () => {
    show({ room: { name: 'Passage', width: 4, height: 4 } })
    open()
    expect(screen.queryByText('This room')).toBeNull()
    expect(within(screen.getByRole('group', { name: 'Rooms' })).getAllByRole('button')[0]).toHaveAccessibleName(/^Living room, /)
  })
})

describe('adding a piece', () => {
  it('hands the piece over when it is pressed, and folds the list away', () => {
    const onAdd = vi.fn()
    opened('Pooja room', { onAdd })
    fireEvent.click(screen.getByRole('button', { name: 'Add Pooja unit' }))
    expect(onAdd).toHaveBeenCalledTimes(1)
    expect(onAdd.mock.calls[0][0]).toMatchObject({ type: 'pooja-unit', label: 'Pooja unit', width: 0.9, depth: 0.4, height: 1.8 })
    expect(button()).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('group')).toBeNull()
    expect(button()).toHaveFocus()
  })

  it('starts from the list of rooms the next time it is opened', () => {
    opened('Kitchen')
    fireEvent.click(screen.getByRole('button', { name: 'Add Fridge' }))
    open()
    expect(screen.getByRole('group', { name: 'Rooms' })).toBeInTheDocument()
    expect(box()).toHaveValue('')
  })
})

describe('searching the furniture', () => {
  it('has a search box in the opened list, empty to begin with', () => {
    show()
    open()
    expect(box()).toHaveValue('')
    expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull()
  })

  it('narrows to the matches of all the rooms as you type, with a picture each, and counts them', () => {
    show()
    open()
    type('fan')
    expect(names()).toEqual(['Add Ceiling fan'])
    expect(screen.getByText('1 match')).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Search results' })).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Rooms' })).toBeNull() // (a search shows the pieces, not the rooms)
    expect(document.querySelectorAll('[data-picker-preview]')).toHaveLength(1)
    type('light')
    expect(cards()).toHaveLength(2)
    expect(screen.getByText('2 matches')).toBeInTheDocument()
  })

  it('searches every room, also from inside one', () => {
    opened('Bedroom')
    type('fridge')
    expect(names()).toEqual(['Add Fridge'])
    type('')
    expect(screen.getByRole('group', { name: 'Bedroom' })).toBeInTheDocument() // (and the room is back when the search is emptied)
  })

  it('finds a piece by another name for it', () => {
    show()
    open()
    type('mandir')
    expect(names()).toEqual(['Add Pooja unit'])
    type('Air Conditioner')
    expect(names()).toEqual(['Add Split AC'])
    type('AC')
    expect(names()).toEqual(['Add Split AC'])
  })

  it('still adds the piece that was found, and folds the list away', () => {
    const onAdd = vi.fn()
    show({ onAdd })
    open()
    type('curtain')
    fireEvent.click(cards()[0])
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ type: 'curtain' }))
    expect(button()).toHaveAttribute('aria-expanded', 'false')
  })

  it('says so when nothing matches, and offers a way back to the rooms', () => {
    show()
    open()
    type('xyz')
    expect(screen.getByText('Nothing matches “xyz”.')).toBeInTheDocument()
    expect(screen.queryAllByRole('button', { name: /^Add / })).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: 'Show everything' }))
    expect(box()).toHaveValue('')
    expect(screen.getByRole('group', { name: 'Rooms' })).toBeInTheDocument()
    expect(screen.queryByText(/Nothing matches/)).toBeNull()
  })

  it('shortens a very long search in that note', () => {
    show()
    open()
    type('q'.repeat(55))
    expect(screen.getByText(`Nothing matches “${'q'.repeat(30)}…”.`)).toBeInTheDocument()
  })

  it('treats spaces and punctuation alone as no search at all', () => {
    show()
    open()
    type('  ?! ')
    expect(screen.getByRole('group', { name: 'Rooms' })).toBeInTheDocument()
    expect(screen.queryByText(/Nothing matches/)).toBeNull()
  })

  it('has a button that clears the search and puts the cursor back in the box', () => {
    show()
    open()
    type('fan')
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(box()).toHaveValue('')
    expect(box()).toHaveFocus()
    expect(screen.getByRole('group', { name: 'Rooms' })).toBeInTheDocument()
  })
})

describe('from the keyboard', () => {
  it('puts the focus on the first room when the list opens, and back on the button when it closes', () => {
    show()
    open()
    expect(rowOf('Living room')).toHaveFocus()
    key(document.activeElement, 'Escape')
    expect(button()).toHaveFocus()
  })

  it('puts the focus on the first piece when a room opens, and on that room again when going back', () => {
    show()
    open()
    room('Kitchen')
    expect(cards()[0]).toHaveFocus()
    key(document.activeElement, 'Escape')
    expect(rowOf('Kitchen')).toHaveFocus()
  })

  it('steps back one thing at a time on Escape: what was typed, then the room, then the list', () => {
    show()
    open()
    room('Bedroom')
    type('fan')
    key(box(), 'Escape')
    expect(box()).toHaveValue('')
    expect(screen.getByRole('group', { name: 'Bedroom' })).toBeInTheDocument()
    key(box(), 'Escape')
    expect(screen.getByRole('group', { name: 'Rooms' })).toBeInTheDocument()
    key(box(), 'Escape')
    expect(button()).toHaveAttribute('aria-expanded', 'false')
  })

  it('leaves Escape alone when the list is closed, and keeps it for itself when open', () => {
    const outside = vi.fn()
    show()
    window.addEventListener('keydown', outside)
    key(button(), 'Escape')
    expect(outside).toHaveBeenCalledTimes(1)
    open()
    key(document.activeElement, 'Escape')
    expect(outside).toHaveBeenCalledTimes(1) // (that Escape was for the list)
    window.removeEventListener('keydown', outside)
  })

  it('moves through the box, Back and the pieces with the arrow keys, and stops at either end', () => {
    show()
    open()
    room('Bathroom')
    key(document.activeElement, 'ArrowUp')
    expect(screen.getByRole('button', { name: 'Back to the rooms' })).toHaveFocus()
    key(document.activeElement, 'ArrowUp')
    expect(box()).toHaveFocus()
    key(box(), 'ArrowUp')
    expect(box()).toHaveFocus()
    key(box(), 'ArrowDown')
    key(document.activeElement, 'ArrowDown')
    expect(cards()[0]).toHaveFocus()
    key(cards()[0], 'ArrowDown')
    expect(cards()[1]).toHaveFocus()
    key(cards()[1], 'End')
    expect(cards().at(-1)).toHaveFocus()
    key(cards().at(-1), 'ArrowDown')
    expect(cards().at(-1)).toHaveFocus()
    key(cards().at(-1), 'Home')
    expect(box()).toHaveFocus()
  })

  it('moves from the box to the first match on the Down arrow', () => {
    show()
    open()
    type('light')
    key(box(), 'ArrowDown')
    expect(cards()[0]).toHaveFocus()
  })

  it('moves down the rooms on the arrow keys', () => {
    show()
    open()
    key(rowOf('Living room'), 'ArrowDown')
    expect(rowOf('Bedroom')).toHaveFocus()
  })

  it('leaves the box on Enter, which puts a phone keyboard away, without adding anything', () => {
    const onAdd = vi.fn()
    show({ onAdd })
    open()
    box().focus()
    type('fan')
    key(box(), 'Enter')
    expect(box()).not.toHaveFocus()
    expect(onAdd).not.toHaveBeenCalled()
  })

  it('keeps typing for the editor: the box is a text field, so the plan\'s shortcuts leave it alone', () => {
    show()
    open()
    expect(box().tagName).toBe('INPUT')
  })
})

describe('the custom item, outside pieces and people for scale', () => {
  it('has the custom item in its own row, with a picture, that does not add anything until it has a name and a size', () => {
    const onAdd = vi.fn()
    show({ onAdd })
    open()
    const row = screen.getByRole('button', { name: 'Add Custom item' })
    expect(row.querySelector('[data-picker-preview]')).not.toBeNull()
    expect(row).toHaveTextContent('Name and size')
    fireEvent.click(row)
    expect(onAdd).not.toHaveBeenCalled()
    expect(screen.getByRole('form', { name: 'Custom item' })).toBeInTheDocument()
    expect(screen.queryByRole('searchbox')).toBeNull()
  })

  it('lists the outside pieces and people in their own rooms', () => {
    const { unmount } = opened('Outside')
    expect(names()).toEqual(expect.arrayContaining(['Add Car', 'Add Tree', 'Add Gate', 'Add Compound wall']))
    unmount()
    opened('People for scale')
    expect(screen.getByRole('button', { name: 'Add Child' })).toHaveTextContent('1.1m tall')
  })

  it('hands over the custom item once it is filled in, then shows the button again', () => {
    const onAdd = vi.fn()
    show({ onAdd })
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Add Custom item' }))
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Baby cot' } })
    fireEvent.change(screen.getByLabelText(/^Width/), { target: { value: '0.7' } })
    fireEvent.change(screen.getByLabelText(/^Depth/), { target: { value: '1.3' } })
    fireEvent.change(screen.getByLabelText(/^Height/), { target: { value: '0.9' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add to the room' }))
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ type: 'custom', label: 'Baby cot', width: 0.7, depth: 1.3, height: 0.9 }))
    expect(button()).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('form')).toBeNull()
  })

  it('goes back to the list of rooms from the form without adding anything', () => {
    const onAdd = vi.fn()
    show({ onAdd })
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Add Custom item' }))
    fireEvent.click(screen.getByRole('button', { name: 'Back to the list' }))
    expect(onAdd).not.toHaveBeenCalled()
    expect(screen.getByRole('group', { name: 'Rooms' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add Custom item' })).toHaveFocus()
  })

  it('finds the custom item, a car and a person by the words people would use', () => {
    show()
    open()
    type('my own size')
    expect(names()).toEqual(['Add Custom item'])
    type('parking')
    expect(names()).toEqual(expect.arrayContaining(['Add Car', 'Add Two-wheeler']))
    type('person')
    expect(names()).toEqual(['Add Adult', 'Add Tall adult', 'Add Child'])
  })

  it('has a switch for people, which is on, and which a person added brings back on', () => {
    const onAdd = vi.fn()
    opened('People for scale', { onAdd })
    const people = screen.getByRole('checkbox', { name: /Show people/ })
    expect(people).toBeChecked()
    fireEvent.click(people)
    expect(people).not.toBeChecked()
    expect(usePeopleStore.getState().showPeople).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Add Adult' }))
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ type: 'person-adult' }))
    expect(usePeopleStore.getState().showPeople).toBe(true)
  })

  it('has the people switch in the people room only', () => {
    opened('Bedroom')
    expect(screen.queryByRole('checkbox')).toBeNull()
  })
})

describe('what is on screen', () => {
  it('uses short labels only: nothing over 100 letters anywhere in the opened list, in any room', () => {
    FURNITURE_ROOMS.forEach((r) => {
      const { unmount } = opened(r.name)
      const longest = Math.max(...[...document.querySelectorAll('*')].map((el) => (el.children.length === 0 ? (el.textContent ?? '').length : 0)))
      expect(longest, r.name).toBeLessThanOrEqual(100)
      unmount()
    })
  })
})
