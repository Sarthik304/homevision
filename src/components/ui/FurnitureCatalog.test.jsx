// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import FurnitureCatalog from './FurnitureCatalog'
import { FURNITURE_CATEGORIES, FURNITURE_PRESETS } from '../../constants/furniture'
import { getColors } from '../../theme'
import usePeopleStore from '../../store/usePeopleStore'

const color = getColors(false)
const show = (props) => render(<FurnitureCatalog presets={FURNITURE_PRESETS} onAdd={() => {}} color={color} unit="m" {...props} />)
const box = () => screen.getByRole('searchbox', { name: 'Search furniture' })
const type = (text) => fireEvent.change(box(), { target: { value: text } })
const cards = () => screen.getAllByRole('button', { name: /^Add / })

describe('the furniture list', () => {
  it('offers a card for every piece, in groups named after the rooms they go in', () => {
    show()
    expect(cards()).toHaveLength(FURNITURE_PRESETS.length)
    FURNITURE_CATEGORIES.forEach((category) => expect(screen.getByRole('group', { name: category })).toBeInTheDocument())
    expect(within(screen.getByRole('group', { name: 'Lights, fans & AC' })).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(
      expect.arrayContaining(['Add Ceiling fan', 'Add Split AC', 'Add Ceiling light', 'Add Pendant light'])
    )
    expect(within(screen.getByRole('group', { name: 'Bedroom' })).getByRole('button', { name: 'Add Wardrobe' })).toBeInTheDocument()
  })

  it('hands a piece over when its card is pressed', () => {
    const onAdd = vi.fn()
    show({ onAdd })
    fireEvent.click(screen.getByRole('button', { name: 'Add Pooja unit' }))
    expect(onAdd).toHaveBeenCalledTimes(1)
    expect(onAdd.mock.calls[0][0]).toMatchObject({ type: 'pooja-unit', label: 'Pooja unit', width: 0.9, depth: 0.4, height: 1.8 })
  })

  it('shows the size in the chosen unit, and says when a piece is fixed to the wall or the ceiling', () => {
    show({ unit: 'ft' })
    expect(screen.getByRole('button', { name: 'Add Split AC' })).toHaveTextContent('2.95ft × 0.82ft · On the wall')
    expect(screen.getByRole('button', { name: 'Add Ceiling fan' })).toHaveTextContent('On the ceiling')
    expect(screen.getByRole('button', { name: 'Add Sofa' })).not.toHaveTextContent('On the')
  })

  it('asks for a 44 px target on a touch screen', () => {
    const { container } = show()
    expect(container.firstChild).toHaveAttribute('data-roomy')
    expect(container.firstChild).toContainElement(box())
  })
})

describe('searching the furniture list', () => {
  it('has a search box, empty to begin with', () => {
    show()
    expect(box()).toHaveValue('')
    expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull()
  })

  it('narrows the list as you type, and counts what it found', () => {
    show()
    type('fan')
    expect(cards().map((b) => b.getAttribute('aria-label'))).toEqual(['Add Ceiling fan'])
    expect(screen.getByText('1 match')).toBeInTheDocument()
    expect(screen.queryByRole('group')).toBeNull() // (a search shows a plain list, not the groups)
    type('light')
    expect(cards()).toHaveLength(2)
    expect(screen.getByText('2 matches')).toBeInTheDocument()
  })

  it('finds a piece by another name for it', () => {
    show()
    type('mandir')
    expect(cards().map((b) => b.getAttribute('aria-label'))).toEqual(['Add Pooja unit'])
    type('Air Conditioner')
    expect(cards().map((b) => b.getAttribute('aria-label'))).toEqual(['Add Split AC'])
    type('AC')
    expect(cards().map((b) => b.getAttribute('aria-label'))).toEqual(['Add Split AC'])
  })

  it('still adds the piece that was found', () => {
    const onAdd = vi.fn()
    show({ onAdd })
    type('curtain')
    fireEvent.click(cards()[0])
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ type: 'curtain' }))
  })

  it('says so when nothing matches, and offers a way back to the whole list', () => {
    show()
    type('xyz')
    expect(screen.getByText('Nothing matches “xyz”.')).toBeInTheDocument()
    expect(screen.queryAllByRole('button', { name: /^Add / })).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: 'Show everything' }))
    expect(box()).toHaveValue('')
    expect(cards()).toHaveLength(FURNITURE_PRESETS.length)
    expect(screen.queryByText(/Nothing matches/)).toBeNull()
  })

  it('shortens a very long search in that note', () => {
    show()
    type('q'.repeat(55))
    expect(screen.getByText(`Nothing matches “${'q'.repeat(30)}…”.`)).toBeInTheDocument()
  })

  it('treats spaces and punctuation alone as no search at all', () => {
    show()
    type('  ?! ')
    expect(cards()).toHaveLength(FURNITURE_PRESETS.length)
    expect(screen.queryByText(/Nothing matches/)).toBeNull()
  })

  it('has a button that clears the search and puts the cursor back in the box', () => {
    show()
    type('fan')
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(box()).toHaveValue('')
    expect(box()).toHaveFocus()
    expect(cards()).toHaveLength(FURNITURE_PRESETS.length)
  })
})

describe('searching the furniture list from the keyboard', () => {
  it('clears the search on Escape, once, and leaves Escape alone when there is nothing to clear', () => {
    const outside = vi.fn()
    show()
    window.addEventListener('keydown', outside)
    type('fan')
    fireEvent.keyDown(box(), { key: 'Escape' })
    expect(box()).toHaveValue('')
    expect(outside).not.toHaveBeenCalled() // (that Escape was for the search box)
    fireEvent.keyDown(box(), { key: 'Escape' })
    expect(outside).toHaveBeenCalledTimes(1)
    window.removeEventListener('keydown', outside)
  })

  it('moves to the first match on the Down arrow', () => {
    show()
    type('light')
    fireEvent.keyDown(box(), { key: 'ArrowDown' })
    expect(cards()[0]).toHaveFocus()
  })

  it('moves to the first card of the whole list on the Down arrow when nothing was typed', () => {
    show()
    fireEvent.keyDown(box(), { key: 'ArrowDown' })
    expect(cards()[0]).toHaveFocus()
  })

  it('leaves the box on Enter, which puts a phone keyboard away, without adding anything', () => {
    const onAdd = vi.fn()
    show({ onAdd })
    box().focus()
    type('fan')
    fireEvent.keyDown(box(), { key: 'Enter' })
    expect(box()).not.toHaveFocus()
    expect(onAdd).not.toHaveBeenCalled()
  })

  it('keeps typing for the editor: the box is a text field, so the plan\'s shortcuts leave it alone', () => {
    show()
    expect(box().tagName).toBe('INPUT')
  })
})

describe('the custom item, outside pieces and people for scale', () => {
  it('lists them in their own groups, and does not add the custom item until it has a name and a size', () => {
    const onAdd = vi.fn()
    show({ onAdd })
    ;['Your own', 'Outside', 'People for scale'].forEach((name) => expect(screen.getByRole('group', { name })).toBeInTheDocument())
    expect(within(screen.getByRole('group', { name: 'Outside' })).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(
      expect.arrayContaining(['Add Car', 'Add Tree', 'Add Gate', 'Add Compound wall'])
    )
    expect(within(screen.getByRole('group', { name: 'People for scale' })).getByRole('button', { name: 'Add Child' })).toHaveTextContent('1.1m tall')
    fireEvent.click(screen.getByRole('button', { name: 'Add Custom item' }))
    expect(onAdd).not.toHaveBeenCalled()
    expect(screen.getByRole('form', { name: 'Custom item' })).toBeInTheDocument()
    expect(screen.queryByRole('searchbox')).toBeNull()
  })

  it('hands over the custom item once it is filled in, then shows the list again', () => {
    const onAdd = vi.fn()
    show({ onAdd })
    fireEvent.click(screen.getByRole('button', { name: 'Add Custom item' }))
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Baby cot' } })
    fireEvent.change(screen.getByLabelText(/^Width/), { target: { value: '0.7' } })
    fireEvent.change(screen.getByLabelText(/^Depth/), { target: { value: '1.3' } })
    fireEvent.change(screen.getByLabelText(/^Height/), { target: { value: '0.9' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add to the room' }))
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ type: 'custom', label: 'Baby cot', width: 0.7, depth: 1.3, height: 0.9 }))
    expect(screen.getByRole('searchbox', { name: 'Search furniture' })).toBeInTheDocument()
  })

  it('goes back to the list from the form without adding anything', () => {
    const onAdd = vi.fn()
    show({ onAdd })
    fireEvent.click(screen.getByRole('button', { name: 'Add Custom item' }))
    fireEvent.click(screen.getByRole('button', { name: 'Back to the list' }))
    expect(onAdd).not.toHaveBeenCalled()
    expect(screen.getByRole('searchbox')).toBeInTheDocument()
  })

  it('finds the custom item, a car and a person by the words people would use', () => {
    show()
    type('my own size')
    expect(cards().map((b) => b.getAttribute('aria-label'))).toEqual(['Add Custom item'])
    type('parking')
    expect(cards().map((b) => b.getAttribute('aria-label'))).toEqual(expect.arrayContaining(['Add Car', 'Add Two-wheeler']))
    type('person')
    expect(cards().map((b) => b.getAttribute('aria-label'))).toEqual(['Add Adult', 'Add Tall adult', 'Add Child'])
  })

  it('has a switch for people, which is on, and which a person added brings back on', () => {
    const onAdd = vi.fn()
    show({ onAdd })
    const people = screen.getByRole('checkbox', { name: /Show people/ })
    expect(people).toBeChecked()
    fireEvent.click(people)
    expect(people).not.toBeChecked()
    expect(usePeopleStore.getState().showPeople).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Add Adult' }))
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ type: 'person-adult' }))
    expect(usePeopleStore.getState().showPeople).toBe(true)
  })
})
