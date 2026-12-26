// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import LightControl from './LightControl'
import useLightStore from '../../store/useLightStore'
import { getColors } from '../../theme'

const color = getColors(false)
const ROOMS = [
  { id: 'a', name: 'Kitchen', level: 0 },
  { id: 'b', name: 'Hall', level: 0 },
]

const show = (props) => render(<LightControl rooms={ROOMS} north={null} darkMode={false} roofOn={false} color={color} {...props} />)
const openIt = () => fireEvent.click(screen.getByRole('button', { name: /Sun & lights/ }))
const panel = () => screen.getByRole('group', { name: 'Sun and lights' })
const sunLine = () => panel().querySelector('[data-sun-line]').textContent
const northNote = () => panel().querySelector('[data-north-note]')?.textContent ?? null
const asTouch = (touch) => {
  window.matchMedia = vi.fn((query) => ({ matches: touch && /pointer: coarse/.test(query) && !/orientation/.test(query), addEventListener() {}, removeEventListener() {} }))
}

beforeEach(() => {
  localStorage.clear()
  asTouch(false)
  useLightStore.setState({ time: null, shadows: true, night: false, off: [], scope: 'd1' })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('the Sun & lights button', () => {
  it('is closed to begin with, and opens and closes the panel', () => {
    show()
    const button = screen.getByRole('button', { name: /Sun & lights/ })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('group', { name: 'Sun and lights' })).toBeNull()
    fireEvent.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(panel()).toBeInTheDocument()
    fireEvent.click(button)
    expect(screen.queryByRole('group', { name: 'Sun and lights' })).toBeNull()
  })

  it('closes with Escape, with the little ×, and when you press anywhere else, and keeps the focus on the button', () => {
    show()
    openIt()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('group', { name: 'Sun and lights' })).toBeNull()
    expect(screen.getByRole('button', { name: /Sun & lights/ })).toHaveFocus()
    openIt()
    fireEvent.click(within(panel()).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('group', { name: 'Sun and lights' })).toBeNull()
    openIt()
    fireEvent.pointerDown(document.body)
    expect(screen.queryByRole('group', { name: 'Sun and lights' })).toBeNull()
    openIt()
    fireEvent.pointerDown(within(panel()).getByText('Shadows'))
    expect(panel()).toBeInTheDocument()
  })

  it('is plain until a time or the night is chosen, then it shows that something is on', () => {
    show()
    const button = screen.getByRole('button', { name: /Sun & lights/ })
    const plain = button.style.background
    useLightStore.setState({ time: 8 * 60 })
    cleanup()
    show()
    expect(screen.getByRole('button', { name: /Sun & lights/ }).style.background).not.toBe(plain)
  })
})

describe('the sun', () => {
  it('starts with the usual light, with the "Usual" choice pressed and no time on the slider', () => {
    show()
    openIt()
    const choices = within(screen.getByRole('group', { name: 'Time of day' }))
    expect(choices.getByRole('button', { name: 'Usual' })).toHaveAttribute('aria-pressed', 'true')
    expect(choices.getByRole('button', { name: 'Noon' })).toHaveAttribute('aria-pressed', 'false')
    expect(sunLine()).toMatch(/usual one/)
    expect(screen.getByRole('slider', { name: 'Time' })).toHaveAttribute('aria-valuetext', 'No time chosen: the usual light')
    expect(northNote()).toBeNull() // (nothing to say about north while the sun is not in use)
  })

  it('Morning, Noon and Evening put the sun at their time, and say which one is on', () => {
    show()
    openIt()
    const choices = within(screen.getByRole('group', { name: 'Time of day' }))
    fireEvent.click(choices.getByRole('button', { name: 'Morning' }))
    expect(useLightStore.getState().time).toBe(8 * 60)
    expect(choices.getByRole('button', { name: 'Morning' })).toHaveAttribute('aria-pressed', 'true')
    expect(panel().querySelector('[data-sun-time]').textContent).toBe('8:00 am')
    fireEvent.click(choices.getByRole('button', { name: 'Noon' }))
    expect(useLightStore.getState().time).toBe(12 * 60)
    fireEvent.click(choices.getByRole('button', { name: 'Evening' }))
    expect(useLightStore.getState().time).toBe(17 * 60)
    expect(screen.getByRole('slider', { name: 'Time' })).toHaveAttribute('aria-valuetext', '5:00 pm, evening')
    fireEvent.click(choices.getByRole('button', { name: 'Usual' }))
    expect(useLightStore.getState().time).toBeNull()
  })

  it('the slider moves the sun in quarter hours between 6 am and 6 pm', () => {
    show()
    openIt()
    const slider = screen.getByRole('slider', { name: 'Time' })
    expect(slider).toHaveAttribute('min', '360')
    expect(slider).toHaveAttribute('max', '1080')
    expect(slider).toHaveAttribute('step', '15')
    fireEvent.change(slider, { target: { value: '615' } })
    expect(useLightStore.getState().time).toBe(615)
    expect(slider).toHaveAttribute('aria-valuetext', '10:15 am, morning')
  })

  it('says it is not set, and does not claim a direction, when north is not set', () => {
    useLightStore.setState({ time: 8 * 60 })
    show({ north: null })
    openIt()
    expect(northNote()).toMatch(/North is not set/)
    expect(northNote()).toMatch(/only a guess/)
    expect(northNote()).toMatch(/compass at the top left of the plan/)
    expect(sunLine()).toBe('8:00 am, morning.')
    expect(sunLine()).not.toMatch(/east|west|south|north/i)
  })

  it('follows north when it is set, and names where the sun is', () => {
    useLightStore.setState({ time: 12 * 60 })
    show({ north: 40 })
    openIt()
    expect(northNote()).toBe('North is set (40°), so the sun follows it.')
    expect(sunLine()).toBe('12:00 pm, around noon. The sun is in the south, 70° up.')
  })

  it('is described plainly as a simple guide', () => {
    show()
    openIt()
    expect(panel().textContent).toMatch(/A simple guide: the sun is taken to rise in the east/)
    expect(panel().textContent).toMatch(/whatever the date or place/)
  })

  it('points to the roof when it is off, and to dark mode when that is on', () => {
    useLightStore.setState({ time: 8 * 60 })
    show({ roofOn: false, darkMode: true })
    openIt()
    expect(panel().textContent).toMatch(/The roof is off/)
    expect(panel().textContent).toMatch(/Dark mode is on/)
    cleanup()
    show({ roofOn: true, darkMode: false })
    openIt()
    expect(panel().textContent).not.toMatch(/The roof is off/)
    expect(panel().textContent).not.toMatch(/Dark mode is on/)
  })

  it('tells the person when the browser would not keep the choice', () => {
    show()
    openIt()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full')
    })
    fireEvent.click(within(screen.getByRole('group', { name: 'Time of day' })).getByRole('button', { name: 'Noon' }))
    expect(within(panel()).getByRole('status').textContent).toMatch(/would not keep that/)
    expect(useLightStore.getState().time).toBe(12 * 60) // (and it still works for now)
  })
})

describe('shadows and the Night view', () => {
  it('Shadows is on to begin with and can be switched off and on', () => {
    show()
    openIt()
    const shadows = within(panel()).getByLabelText('Shadows')
    expect(shadows).toBeChecked()
    fireEvent.click(shadows)
    expect(useLightStore.getState().shadows).toBe(false)
    fireEvent.click(shadows)
    expect(useLightStore.getState().shadows).toBe(true)
  })

  it('the Night view is off to begin with, and switches on and off', () => {
    show()
    openIt()
    const nightView = within(panel()).getByLabelText('Night view')
    expect(nightView).not.toBeChecked()
    expect(panel().textContent).toMatch(/Room lights show when Night view is on/)
    fireEvent.click(nightView)
    expect(useLightStore.getState().night).toBe(true)
    expect(screen.getByRole('button', { name: /Sun & lights/ }).textContent).toMatch(/🌙/)
    expect(panel().textContent).not.toMatch(/Room lights show when Night view is on/)
    fireEvent.click(nightView)
    expect(useLightStore.getState().night).toBe(false)
  })
})

describe('the light in each room', () => {
  it('has a switch for every room, all on to begin with, named for the room', () => {
    show()
    openIt()
    expect(within(panel()).getByRole('checkbox', { name: 'Light in Kitchen' })).toBeChecked()
    expect(within(panel()).getByRole('checkbox', { name: 'Light in Hall' })).toBeChecked()
  })

  it('switches one room off and on, keeping it for the design', () => {
    show()
    openIt()
    fireEvent.click(within(panel()).getByRole('checkbox', { name: 'Light in Kitchen' }))
    expect(useLightStore.getState().off).toEqual(['a'])
    expect(within(panel()).getByRole('checkbox', { name: 'Light in Kitchen' })).not.toBeChecked()
    expect(JSON.parse(localStorage.getItem('homevision:roomlights'))).toEqual({ d1: ['a'] })
    fireEvent.click(within(panel()).getByRole('checkbox', { name: 'Light in Kitchen' }))
    expect(useLightStore.getState().off).toEqual([])
  })

  it('All off and All on do every room', () => {
    show()
    openIt()
    fireEvent.click(within(panel()).getByRole('button', { name: 'All off' }))
    expect(useLightStore.getState().off).toEqual(['a', 'b'])
    expect(within(panel()).getByRole('checkbox', { name: 'Light in Hall' })).not.toBeChecked()
    fireEvent.click(within(panel()).getByRole('button', { name: 'All on' }))
    expect(useLightStore.getState().off).toEqual([])
  })

  it('works for rooms whose id is a number, as the sample home\'s are', () => {
    show({ rooms: [{ id: 1, name: 'Kitchen', level: 0 }, { id: 2, name: 'Hall', level: 0 }] })
    openIt()
    fireEvent.click(within(panel()).getByRole('button', { name: 'All off' }))
    expect(useLightStore.getState().off).toEqual([1, 2])
    expect(within(panel()).getByRole('checkbox', { name: 'Light in Hall' })).not.toBeChecked()
    fireEvent.click(within(panel()).getByRole('checkbox', { name: 'Light in Hall' }))
    expect(useLightStore.getState().off).toEqual([1])
  })

  it('names the floor of each room when the house has more than one', () => {
    show({ rooms: [{ id: 'a', name: 'Kitchen', level: 0 }, { id: 'c', name: 'Study', level: 1 }] })
    openIt()
    expect(within(panel()).getByRole('checkbox', { name: 'Light in Kitchen (Ground floor)' })).toBeInTheDocument()
    expect(within(panel()).getByRole('checkbox', { name: 'Light in Study (Level 1)' })).toBeInTheDocument()
  })

  it('says the colour follows the Lighting menu', () => {
    show()
    openIt()
    expect(panel().textContent).toMatch(/colour follows the Lighting menu \(Neutral, Warm or Cold\)/)
  })
})

describe('on a touch screen', () => {
  it('the controls are in a roomy container, which the stylesheet makes 44 px tall for a finger', () => {
    asTouch(true)
    const { container } = show()
    openIt()
    expect(container.firstChild).toHaveAttribute('data-roomy')
    expect(container.firstChild.contains(panel())).toBe(true)
  })
})
