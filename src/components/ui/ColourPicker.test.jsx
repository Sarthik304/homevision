// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import ColourPicker from './ColourPicker'
import useColourStore from '../../store/useColourStore'
import { getColors } from '../../theme'

const color = getColors(false)

function show(props = {}) {
  const spies = { onChange: vi.fn(), onNote: vi.fn(), onCopy: vi.fn() }
  const view = render(<ColourPicker value="#d8c3a0" color={color} note={null} {...spies} {...props} />)
  return { ...spies, ...view }
}

beforeEach(() => {
  localStorage.clear()
  useColourStore.setState({ recent: [], favourites: [] })
})

describe('typing a colour', () => {
  it('shows the colour as a hex and as three numbers', () => {
    show()
    expect(screen.getByRole('textbox', { name: 'Colour as a hex code' })).toHaveValue('#d8c3a0')
    expect([screen.getByLabelText('Red, 0 to 255'), screen.getByLabelText('Green, 0 to 255'), screen.getByLabelText('Blue, 0 to 255')].map((i) => i.value)).toEqual(['216', '195', '160'])
  })

  it('sets the colour from a hex typed in any way, when the field is left or Enter is pressed', () => {
    const { onChange } = show()
    const hex = screen.getByRole('textbox', { name: 'Colour as a hex code' })
    fireEvent.change(hex, { target: { value: '8ECAE6' } })
    expect(onChange).not.toHaveBeenCalled() // (not while it is being typed)
    fireEvent.keyDown(hex, { key: 'Enter' })
    expect(onChange).toHaveBeenCalledWith('#8ecae6')
    fireEvent.change(hex, { target: { value: '#abc' } })
    fireEvent.blur(hex)
    expect(onChange).toHaveBeenLastCalledWith('#aabbcc')
  })

  it('says what is wrong, and keeps the colour, when what was typed is not a colour', () => {
    const { onChange } = show()
    const hex = screen.getByRole('textbox', { name: 'Colour as a hex code' })
    fireEvent.change(hex, { target: { value: 'blueish' } })
    fireEvent.blur(hex)
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByText(/That is not a colour\. Type six letters or numbers/)).toBeInTheDocument()
    expect(hex).toHaveValue('#d8c3a0')
  })

  it('sets the colour from the red, green and blue numbers, and keeps a number to 0 to 255', () => {
    const { onChange } = show()
    fireEvent.change(screen.getByLabelText('Red, 0 to 255'), { target: { value: '255' } })
    expect(onChange).toHaveBeenLastCalledWith('#ffc3a0')
    fireEvent.change(screen.getByLabelText('Blue, 0 to 255'), { target: { value: '400' } })
    expect(onChange).toHaveBeenLastCalledWith('#d8c3ff')
    expect(screen.getByText(/Colour numbers run from 0 to 255/)).toBeInTheDocument()
  })
})

describe('a name and a code for the colour', () => {
  it('shows what was written, and saves a name and code when the field is left', () => {
    const { onNote } = show({ note: { name: 'Warm beige', code: '7841' } })
    expect(screen.getByLabelText('Colour name')).toHaveValue('Warm beige')
    const code = screen.getByLabelText('Paint code')
    expect(code).toHaveValue('7841')
    fireEvent.change(code, { target: { value: 'AP 7841' } })
    fireEvent.blur(code)
    expect(onNote).toHaveBeenCalledWith({ name: 'Warm beige', code: 'AP 7841' }, '#d8c3a0') // (and says which colour it is for)
  })

  it('says the colour is saved as its hex, whatever is written next to it', () => {
    show({ note: { name: 'Warm beige' } })
    expect(screen.getByText(/Written next to this colour: Warm beige\./)).toBeInTheDocument()
    expect(screen.getByText(/The colour is saved as #d8c3a0/)).toBeInTheDocument()
  })

  it('is left out where there is nowhere to write it down', () => {
    show({ onNote: undefined })
    expect(screen.queryByLabelText('Colour name')).toBeNull()
  })
})

describe('the everyday names', () => {
  const open = () => fireEvent.click(screen.getByRole('button', { name: /^Colour names/ }))

  it('are listed on request, plainly said not to be a maker\'s range', () => {
    show()
    expect(screen.queryByRole('group', { name: 'Everyday names' })).toBeNull()
    open()
    expect(screen.getByRole('group', { name: 'Everyday names' })).toBeInTheDocument()
    expect(screen.getByText(/not a paint maker/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sage green, #a3b59a' })).toBeInTheDocument()
  })

  it('set the colour and write its name next to it, and say so', () => {
    const { onChange, onNote } = show()
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Sage green, #a3b59a' }))
    expect(onChange).toHaveBeenCalledWith('#a3b59a')
    expect(onNote).toHaveBeenCalledWith({ name: 'Sage green', code: undefined }, '#a3b59a') // (the colour just chosen, not the one it replaced: the room is not given it until after)
    expect(screen.getByText('Sage green chosen. Its colour is #a3b59a.')).toBeInTheDocument()
  })

  it('show the one that is the colour now as chosen', () => {
    show({ value: '#a3b59a' })
    open()
    expect(screen.getByRole('button', { name: 'Sage green, #a3b59a' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Warm beige, #d8c3a0' })).toHaveAttribute('aria-pressed', 'false')
  })
})

describe('recent and favourite colours', () => {
  it('tell where to begin while there are none', () => {
    show()
    fireEvent.click(screen.getByRole('button', { name: /^Recent/ }))
    expect(screen.getByText(/Colours you use will be listed here/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^Favourites/ }))
    expect(screen.getByText(/Favourites are kept in this browser, not with the design/)).toBeInTheDocument()
  })

  it('keep a colour as a favourite, say so, and offer it again', () => {
    show()
    fireEvent.click(screen.getByRole('button', { name: '☆ Keep this colour' }))
    expect(screen.getByText('#d8c3a0 is in your favourites.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '★ A favourite colour' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: /^Favourites \(1\)/ }))
    expect(within(screen.getByRole('group', { name: 'Favourite colours' })).getByRole('button', { name: '#d8c3a0' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '★ A favourite colour' }))
    expect(screen.getByText('#d8c3a0 is no longer a favourite.')).toBeInTheDocument()
  })

  it('remember a colour once it has been settled on, and list it, and set it again when it is pressed', () => {
    vi.useFakeTimers()
    const { onChange, rerender } = show()
    rerender(<ColourPicker value="#112233" color={color} note={null} onChange={onChange} onNote={() => {}} />)
    expect(useColourStore.getState().recent).toEqual([]) // (a drag passes through many colours: none is remembered yet)
    act(() => vi.advanceTimersByTime(1000))
    expect(useColourStore.getState().recent).toEqual(['#112233'])
    vi.useRealTimers()
    fireEvent.click(screen.getByRole('button', { name: /^Recent \(1\)/ }))
    fireEvent.click(within(screen.getByRole('group', { name: 'Recent colours' })).getByRole('button', { name: '#112233' }))
    expect(onChange).toHaveBeenCalledWith('#112233')
  })

  it('remember the colour a picker closes on, even straight away', () => {
    const { onChange, rerender, unmount } = show()
    rerender(<ColourPicker value="#445566" color={color} note={null} onChange={onChange} onNote={() => {}} />)
    unmount()
    expect(useColourStore.getState().recent).toEqual(['#445566'])
  })
})

describe('using the colour in other rooms', () => {
  const others = [{ id: 2, name: 'Kitchen' }, { id: 3, name: 'Hall' }, { id: 4, name: 'Study' }]

  it('is offered only when there are other rooms to use it in', () => {
    show({ onCopy: undefined })
    expect(screen.queryByRole('button', { name: /in other rooms/ })).toBeNull()
  })

  it('asks for rooms first, then uses the colour in the ticked ones and says where', () => {
    const { onCopy } = show({ others, copyLabel: 'wall colour' })
    fireEvent.click(screen.getByRole('button', { name: 'Use this wall colour in other rooms' }))
    fireEvent.click(screen.getByRole('button', { name: 'Use it there' }))
    expect(onCopy).not.toHaveBeenCalled()
    expect(screen.getByText('Tick the rooms to use this colour in first.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Kitchen' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Study' }))
    fireEvent.click(screen.getByRole('button', { name: 'Use it there' }))
    expect(onCopy).toHaveBeenCalledWith([2, 4])
    expect(screen.getByText('Wall colour used in Kitchen and 1 other room. A wall with a colour of its own keeps it.')).toBeInTheDocument()
  })

  it('names the room when it is only one', () => {
    show({ others, copyLabel: 'floor colour' })
    fireEvent.click(screen.getByRole('button', { name: 'Use this floor colour in other rooms' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Hall' }))
    fireEvent.click(screen.getByRole('button', { name: 'Use it there' }))
    expect(screen.getByText(/^Floor colour used in Hall\./)).toBeInTheDocument()
  })
})
