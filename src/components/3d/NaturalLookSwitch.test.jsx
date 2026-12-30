// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import NaturalLookSwitch, { NATURAL_LOOK_HELP } from './NaturalLookSwitch'
import LightControl from './LightControl'
import useNaturalLookStore from '../../store/useNaturalLookStore'
import { getColors } from '../../theme'

const color = getColors(false)

beforeEach(() => {
  localStorage.clear()
  useNaturalLookStore.setState({ on: true })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('the Natural look switch', () => {
  it('is on to begin with, with a line of plain words about it', () => {
    render(<NaturalLookSwitch color={color} />)
    expect(screen.getByRole('switch', { name: 'Natural look' })).toBeChecked()
    expect(screen.getByText('Adds slight variation, dirt and wear so surfaces look less flat. Turn it off to see exact paint colours.')).toBeInTheDocument()
    expect(NATURAL_LOOK_HELP).toMatch(/exact paint colours/)
  })

  it('switches off and on, and the store follows', () => {
    render(<NaturalLookSwitch color={color} />)
    const box = screen.getByRole('switch', { name: 'Natural look' })
    fireEvent.click(box)
    expect(box).not.toBeChecked()
    expect(useNaturalLookStore.getState().on).toBe(false)
    fireEvent.click(box)
    expect(box).toBeChecked()
    expect(useNaturalLookStore.getState().on).toBe(true)
  })

  it('is remembered in this browser', () => {
    render(<NaturalLookSwitch color={color} />)
    fireEvent.click(screen.getByRole('switch', { name: 'Natural look' }))
    expect(JSON.parse(localStorage.getItem('homevision:natural-look'))).toEqual({ on: false })
  })

  it('tells its caller when the browser would not keep the choice', () => {
    const onKept = vi.fn()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full')
    })
    render(<NaturalLookSwitch color={color} onKept={onKept} />)
    fireEvent.click(screen.getByRole('switch', { name: 'Natural look' }))
    expect(onKept).toHaveBeenCalledWith(false)
  })

  it('sits in the Sun & lights panel, and the panel says so when the choice would not be kept', () => {
    render(<LightControl rooms={[{ id: 'a', name: 'Kitchen', level: 0 }]} north={null} darkMode={false} roofOn={false} color={color} />)
    fireEvent.click(screen.getByRole('button', { name: /Sun & lights/ }))
    const panel = screen.getByRole('group', { name: 'Sun and lights' })
    const box = within(panel).getByRole('switch', { name: 'Natural look' })
    expect(box).toBeChecked()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full')
    })
    fireEvent.click(box)
    expect(box).not.toBeChecked()
    expect(within(panel).getByRole('status')).toHaveTextContent('This browser would not keep that')
  })
})
