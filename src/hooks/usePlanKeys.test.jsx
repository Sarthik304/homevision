// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render } from '@testing-library/react'
import usePlanKeys from './usePlanKeys'
import useHouseStore from '../store/useHouseStore'
import useGridStore from '../store/useGridStore'
import useToastStore from '../store/useToastStore'
import useShortcutsHelp from '../store/useShortcutsHelp'
import { twoRoomState } from '../test/fixtureRooms'

const initialState = useHouseStore.getState()

function Harness({ children }) {
  usePlanKeys()
  return children ?? null
}

const store = () => useHouseStore.getState()
const room = (id) => store().rooms.find((r) => r.id === id)
const press = (key, init = {}, target = window) => fireEvent.keyDown(target, { key, ...init })

beforeEach(() => {
  useHouseStore.setState({ ...initialState, ...twoRoomState(), activeView: '2d' }, true)
  store().loadRooms(store().rooms)
  useGridStore.setState({ on: false })
  useToastStore.getState().clear()
  useShortcutsHelp.getState().hide()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('the arrow keys', () => {
  it('nudge the selected room a centimetre on a plan in metres, and ten with Shift', () => {
    render(<Harness />)
    store().selectRoom(1)
    press('ArrowRight')
    expect(room(1).x).toBe(0.01)
    press('ArrowDown', { shiftKey: true })
    expect(room(1).y).toBe(0.1)
    press('ArrowLeft')
    press('ArrowUp')
    expect(room(1).x).toBe(0)
    expect(room(1).y).toBe(0.09)
  })

  it('go an inch on a plan in feet', () => {
    render(<Harness />)
    store().setUnit('ft')
    store().selectRoom(2)
    press('ArrowRight')
    expect(room(2).x).toBe(12.0254)
  })

  it('go a grid step, landing on its lines, when the grid is on', () => {
    render(<Harness />)
    useGridStore.setState({ on: true, step: 'medium' }) // (5 cm on a plan in metres)
    store().updateRoom(1, { x: 1.02 })
    store().selectRoom(1)
    press('ArrowRight')
    expect(room(1).x).toBe(1.05)
  })

  it('move every selected room together', () => {
    render(<Harness />)
    store().setSelectedRoomIds([1, 2])
    press('ArrowDown')
    expect([room(1).y, room(2).y]).toEqual([0.01, 0.01])
  })

  it('move a selected piece of furniture instead of its room, and stop it at the room’s wall', () => {
    render(<Harness />)
    store().addFurniture(1, { type: 'sofa', label: 'Sofa', width: 2, depth: 1, height: 0.8, color: '#99c' })
    const sofa = room(1).furniture[0]
    store().selectRoom(1)
    store().selectFurniture(sofa.id)
    const x = sofa.x
    press('ArrowRight', { shiftKey: true })
    expect(room(1).furniture[0].x).toBeCloseTo(x + 0.1, 6)
    expect(room(1).x).toBe(0) // (the room stayed)
    for (let i = 0; i < 200; i++) press('ArrowLeft', { shiftKey: true })
    expect(room(1).furniture[0].x).toBe(0)
  })

  it('leave a locked room where it is, and say why once', () => {
    render(<Harness />)
    store().setRoomLocked(1, true)
    store().selectRoom(1)
    press('ArrowRight')
    press('ArrowRight', { repeat: true })
    expect(room(1).x).toBe(0)
    expect(useToastStore.getState().toast).toMatchObject({ id: 1, message: '“Living Room” is locked — unlock it to move it.' })
  })

  it('do nothing with nothing selected, and leave the key to the page', () => {
    render(<Harness />)
    expect(press('ArrowRight')).toBe(true) // (not cancelled: nothing used it)
    expect(room(1).x).toBe(0)
  })

  it('use up the key when they move something, so the page does not scroll', () => {
    render(<Harness />)
    store().selectRoom(1)
    expect(press('ArrowRight')).toBe(false)
  })

  it('never act while typing in a field', () => {
    const { container } = render(
      <Harness>
        <input aria-label="Room name" />
      </Harness>
    )
    store().selectRoom(1)
    press('ArrowRight', {}, container.querySelector('input'))
    expect(room(1).x).toBe(0)
  })

  it('never act on a slider, which uses them itself', () => {
    const { container } = render(
      <Harness>
        <div role="slider" tabIndex={0} />
      </Harness>
    )
    store().selectRoom(1)
    press('ArrowRight', {}, container.querySelector('[role="slider"]'))
    expect(room(1).x).toBe(0)
  })

  it('never act with a dialog or the right-click menu open', () => {
    const { rerender } = render(
      <Harness>
        <div data-modal="true" />
      </Harness>
    )
    store().selectRoom(1)
    press('ArrowRight')
    rerender(
      <Harness>
        <div role="menu" data-context-menu="true" />
      </Harness>
    )
    press('ArrowRight')
    expect(room(1).x).toBe(0)
  })

  it('never act in the 3D view, where they turn you round', () => {
    render(<Harness />)
    store().selectRoom(1)
    store().setActiveView('3d')
    press('ArrowRight')
    expect(room(1).x).toBe(0)
  })

  it('leave Ctrl, Cmd and Alt with the arrows to the browser', () => {
    render(<Harness />)
    store().selectRoom(1)
    press('ArrowLeft', { altKey: true })
    press('ArrowRight', { metaKey: true })
    press('ArrowRight', { ctrlKey: true })
    expect(room(1).x).toBe(0)
  })

  it('a burst of presses is one step in undo, even when the held key starts repeating after a long pause', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-26T10:00:00Z'))
    render(<Harness />)
    store().selectRoom(1)
    press('ArrowRight')
    vi.advanceTimersByTime(700) // (a slow keyboard: longer than the half second that folds changes together)
    press('ArrowRight', { repeat: true })
    for (let i = 0; i < 10; i++) {
      vi.advanceTimersByTime(33)
      press('ArrowRight', { repeat: true })
    }
    expect(room(1).x).toBeCloseTo(0.12, 6)
    fireEvent.keyUp(window, { key: 'ArrowRight' })
    store().undo()
    expect(room(1).x).toBe(0)
  })

  it('two separate bursts are two steps', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-26T10:00:00Z'))
    render(<Harness />)
    store().selectRoom(1)
    press('ArrowRight')
    fireEvent.keyUp(window, { key: 'ArrowRight' })
    vi.advanceTimersByTime(2000)
    press('ArrowRight')
    fireEvent.keyUp(window, { key: 'ArrowRight' })
    store().undo()
    expect(room(1).x).toBe(0.01)
  })
})

describe('Tab on the plan', () => {
  const planTarget = () => {
    const plan = document.createElement('div')
    plan.setAttribute('data-plan', '')
    plan.tabIndex = 0
    document.body.appendChild(plan)
    return plan
  }

  it('selects the next room, and Shift+Tab the one before', () => {
    render(<Harness />)
    const plan = planTarget()
    expect(press('Tab', {}, plan)).toBe(false)
    expect(store().selectedRoomId).toBe(1)
    press('Tab', {}, plan)
    expect(store().selectedRoomId).toBe(2)
    press('Tab', { shiftKey: true }, plan)
    expect(store().selectedRoomId).toBe(1)
    plan.remove()
  })

  it('lets Tab carry on out of the plan after the last room', () => {
    render(<Harness />)
    const plan = planTarget()
    store().selectRoom(2)
    expect(press('Tab', {}, plan)).toBe(true)
    expect(store().selectedRoomId).toBe(2)
    plan.remove()
  })

  it('leaves Tab alone anywhere but the plan itself', () => {
    const { container } = render(
      <Harness>
        <button>Zoom in</button>
      </Harness>
    )
    expect(press('Tab', {}, container.querySelector('button'))).toBe(true)
    expect(store().selectedRoomId).toBeNull()
  })
})

describe('the G key', () => {
  it('shows and hides the grid', () => {
    render(<Harness />)
    press('g')
    expect(useGridStore.getState().on).toBe(true)
    press('g')
    expect(useGridStore.getState().on).toBe(false)
  })

  it('is just a letter while typing, with Ctrl or Cmd held, or in 3D', () => {
    const { container } = render(
      <Harness>
        <input aria-label="Room name" />
      </Harness>
    )
    press('g', {}, container.querySelector('input'))
    press('g', { ctrlKey: true })
    store().setActiveView('3d')
    press('g')
    expect(useGridStore.getState().on).toBe(false)
  })
})

describe('the ? key', () => {
  it('opens the shortcuts list, and closes it again', () => {
    render(<Harness />)
    press('?')
    expect(useShortcutsHelp.getState().open).toBe(true)
    useShortcutsHelp.getState().hide()
    expect(useShortcutsHelp.getState().open).toBe(false)
  })

  it('is just a question mark while typing', () => {
    const { container } = render(
      <Harness>
        <input aria-label="Room name" />
      </Harness>
    )
    press('?', {}, container.querySelector('input'))
    expect(useShortcutsHelp.getState().open).toBe(false)
  })
})
