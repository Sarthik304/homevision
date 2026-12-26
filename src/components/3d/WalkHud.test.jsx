// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import WalkHud from './WalkHud'
import { INITIAL_ROOMS } from '../../constants/initialLayout'
import { buildLevelSegments } from '../../utils/walkGeometry'
import { minimapLayout } from '../../utils/walkMinimap'

const COLOR = { bg: '#fff', surface: '#eee', border: '#ddd', text: '#000', muted: '#666', brand: '#0058a3', brandTint: '#eef', onBrand: '#fff', accent: '#fd0', onAccent: '#000' }
const SEGMENTS = [buildLevelSegments(INITIAL_ROOMS, 0, new Set())]
const NO_FULLSCREEN = { supported: false, active: false, toggle: () => {} }

let presenceRef
let lookInputRef

// the walker's place in the plan (the walk's world coordinates are the plan's, shifted by `offset`, here none)
const standAt = (x, z, yaw = 0) => Object.assign(presenceRef.current, { active: true, x, y: 0, z, yaw })

function renderHud(props = {}) {
  return render(
    <WalkHud
      rooms={INITIAL_ROOMS}
      segmentsByLevel={SEGMENTS}
      presenceRef={presenceRef}
      lookInputRef={lookInputRef}
      offset={[0, 0]}
      start={{ x: 4.97, z: 7.02, level: 0 }}
      entrance="entrance"
      color={COLOR}
      touch={false}
      landscape={false}
      stickSize={128}
      chipMaxWidth={200}
      fullscreen={NO_FULLSCREEN}
      {...props}
    >
      <button>Exit</button>
    </WalkHud>
  )
}

const letTimePass = (ms) => act(() => vi.advanceTimersByTime(ms))

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  presenceRef = { current: { active: false, x: 0, y: 0, z: 0, yaw: 0 } }
  lookInputRef = { current: { dx: 0, dy: 0, zoom: 0, tap: null } }
  // jsdom has no canvas: a context that accepts every drawing call
  HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => {}, set: () => true })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('WalkHud: the room you are in', () => {
  it('names the room the walk starts in, with a note about the door it starts at that goes after a few seconds', () => {
    renderHud()
    expect(screen.getByRole('status')).toHaveTextContent('Living Room')
    expect(screen.getByRole('status')).toHaveTextContent('At the entrance')
    letTimePass(8000)
    expect(screen.getByRole('status')).toHaveTextContent('Living Room')
    expect(screen.getByRole('status')).not.toHaveTextContent('At the entrance')
  })

  it('drops the note as soon as you are in another room', () => {
    renderHud()
    standAt(1.77, 1.8)
    letTimePass(300)
    expect(screen.getByRole('status')).toHaveTextContent('Bedroom 1')
    expect(screen.getByRole('status')).not.toHaveTextContent('At the entrance')
  })

  it('has no note for a walk that did not start at a door', () => {
    renderHud({ entrance: null })
    expect(screen.getByRole('status')).not.toHaveTextContent('At the')
  })

  it('follows you into another room, and says so outside the house', () => {
    renderHud()
    standAt(1.77, 1.8) // Bedroom 1
    letTimePass(300)
    expect(screen.getByRole('status')).toHaveTextContent('Bedroom 1')
    standAt(-5, -5)
    letTimePass(300)
    expect(screen.getByRole('status')).toHaveTextContent('Outside the house')
  })

  it('works out your room only a few times a second, not every frame', () => {
    renderHud()
    standAt(1.77, 1.8)
    letTimePass(100)
    expect(screen.getByRole('status')).toHaveTextContent('Living Room') // (not looked at yet)
    letTimePass(200)
    expect(screen.getByRole('status')).toHaveTextContent('Bedroom 1')
  })

  it('names the floor under the room when there are several', () => {
    renderHud({ segmentsByLevel: [SEGMENTS[0], SEGMENTS[0]], entrance: null })
    expect(screen.getByRole('status')).toHaveTextContent('Ground floor')
  })
})

describe('WalkHud: the map', () => {
  it('is shown to begin with, goes with the Map button, and the choice is kept', () => {
    renderHud()
    expect(screen.getByRole('group', { name: 'Map of this floor' })).toBeInTheDocument()
    const button = screen.getByRole('button', { name: 'Map' })
    expect(button).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(button)
    expect(screen.queryByRole('group', { name: 'Map of this floor' })).toBeNull()
    expect(button).toHaveAttribute('aria-pressed', 'false')
    expect(localStorage.getItem('homevision:walk-map')).toBe('0')
  })

  it('stays hidden for a walk that starts after it was hidden', () => {
    localStorage.setItem('homevision:walk-map', '0')
    renderHud()
    expect(screen.queryByRole('group', { name: 'Map of this floor' })).toBeNull()
  })

  it('goes with the M key too, but not for Ctrl+M or while typing in a field', () => {
    renderHud()
    fireEvent.keyDown(window, { code: 'KeyM' })
    expect(screen.queryByRole('group', { name: 'Map of this floor' })).toBeNull()
    fireEvent.keyDown(window, { code: 'KeyM', ctrlKey: true })
    expect(screen.queryByRole('group', { name: 'Map of this floor' })).toBeNull()
    fireEvent.keyDown(window, { code: 'KeyM' })
    expect(screen.getByRole('group', { name: 'Map of this floor' })).toBeInTheDocument()
    const field = document.body.appendChild(document.createElement('input'))
    fireEvent.keyDown(field, { code: 'KeyM' })
    expect(screen.getByRole('group', { name: 'Map of this floor' })).toBeInTheDocument()
  })

  it('takes you to a room you tap on it, facing into it', () => {
    renderHud()
    const canvas = screen.getByRole('img', { name: /Map\./ })
    const layout = minimapLayout(INITIAL_ROOMS, 0, { maxWidth: 240, maxHeight: 170 })
    canvas.getBoundingClientRect = () => ({ left: 100, top: 50, width: layout.width, height: layout.height })
    const bedroom = INITIAL_ROOMS.find((r) => r.name === 'Bedroom 1')
    const [px, py] = layout.toMap(1.77, 1.8)
    fireEvent.click(canvas, { clientX: 100 + px, clientY: 50 + py })
    const jump = lookInputRef.current.teleport
    expect(jump).toBeTruthy()
    expect(jump.x).toBeGreaterThan(bedroom.x)
    expect(jump.x).toBeLessThan(bedroom.x + bedroom.width)
    expect(jump.z).toBeGreaterThan(bedroom.y)
    expect(jump.z).toBeLessThan(bedroom.y + bedroom.height)
    expect(typeof jump.yaw).toBe('number')
  })

  it('does nothing for a tap on the room you are in', () => {
    renderHud()
    const canvas = screen.getByRole('img', { name: /Map\./ })
    const layout = minimapLayout(INITIAL_ROOMS, 0, { maxWidth: 240, maxHeight: 170 })
    canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: layout.width, height: layout.height })
    const [px, py] = layout.toMap(3, 6) // (the Living Room, where the walk starts)
    fireEvent.click(canvas, { clientX: px, clientY: py })
    expect(lookInputRef.current.teleport).toBeUndefined()
  })

  it('does nothing for a tap on no room at all (the gap between two parts of the house)', () => {
    const apart = [
      { id: 1, name: 'West', x: 0, y: 0, width: 4, height: 4, rotation: 0, doors: [], interiorWalls: [], furniture: [] },
      { id: 2, name: 'East', x: 10, y: 0, width: 4, height: 4, rotation: 0, doors: [], interiorWalls: [], furniture: [] },
    ]
    renderHud({ rooms: apart, segmentsByLevel: [buildLevelSegments(apart, 0, new Set())], start: { x: 2, z: 2, level: 0 } })
    const canvas = screen.getByRole('img', { name: /Map\./ })
    const layout = minimapLayout(apart, 0, { maxWidth: 240, maxHeight: 170 })
    canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: layout.width, height: layout.height })
    const [gapX, gapY] = layout.toMap(7, 2)
    fireEvent.click(canvas, { clientX: gapX, clientY: gapY })
    expect(lookInputRef.current.teleport).toBeUndefined()
    const [eastX, eastY] = layout.toMap(12, 2)
    fireEvent.click(canvas, { clientX: eastX, clientY: eastY })
    expect(lookInputRef.current.teleport).toBeTruthy()
  })

  it('does not start a look-drag on the view behind it', () => {
    const behind = vi.fn()
    render(
      <div onPointerDown={behind}>
        <WalkHud rooms={INITIAL_ROOMS} segmentsByLevel={SEGMENTS} presenceRef={presenceRef} lookInputRef={lookInputRef} offset={[0, 0]} start={{ x: 4.97, z: 7.02, level: 0 }} color={COLOR} touch={false} landscape={false} stickSize={128} chipMaxWidth={200} fullscreen={NO_FULLSCREEN} />
      </div>
    )
    fireEvent.pointerDown(screen.getByRole('group', { name: 'Map of this floor' }))
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Map' }))
    expect(behind).not.toHaveBeenCalled()
  })
})

describe('WalkHud: full screen', () => {
  it('has no button where the browser has no full screen (an iPhone)', () => {
    renderHud()
    expect(screen.queryByRole('button', { name: 'Full screen' })).toBeNull()
  })

  it('has a button that asks for it, shown pressed once the walk is full screen, and an F key', () => {
    const toggle = vi.fn()
    const { rerender } = renderHud({ fullscreen: { supported: true, active: false, toggle } })
    const button = screen.getByRole('button', { name: 'Full screen' })
    expect(button).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(button)
    fireEvent.keyDown(window, { code: 'KeyF' })
    fireEvent.keyDown(window, { code: 'KeyF', metaKey: true }) // (Cmd+F is the browser's Find)
    expect(toggle).toHaveBeenCalledTimes(2)
    rerender(
      <WalkHud rooms={INITIAL_ROOMS} segmentsByLevel={SEGMENTS} presenceRef={presenceRef} lookInputRef={lookInputRef} offset={[0, 0]} start={{ x: 4.97, z: 7.02, level: 0 }} color={COLOR} touch={false} landscape={false} stickSize={128} chipMaxWidth={200} fullscreen={{ supported: true, active: true, toggle }} />
    )
    expect(screen.getByRole('button', { name: 'Full screen' })).toHaveAttribute('aria-pressed', 'true')
  })
})

describe('WalkHud: on a touch screen', () => {
  it('has buttons a finger can hit, with the names as labels instead of text', () => {
    renderHud({ touch: true, fullscreen: { supported: true, active: false, toggle: () => {} } })
    ;['Map', 'Full screen'].forEach((name) => {
      const button = screen.getByRole('button', { name })
      expect(button.style.minWidth).toBe('44px')
      expect(button.style.minHeight).toBe('44px')
      expect(button).not.toHaveTextContent(name)
    })
    expect(screen.getByRole('img', { name: /Tap a room to go there/ })).toBeInTheDocument()
  })
})
