// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import WalkOverlay from './WalkOverlay'
import { INITIAL_ROOMS } from '../../constants/initialLayout'
import { buildLevelSegments } from '../../utils/walkGeometry'

const COLOR = { bg: '#fff', surface: '#eee', border: '#ddd', text: '#000', muted: '#666', brand: '#0058a3', brandTint: '#eef', onBrand: '#fff', accent: '#fd0', onAccent: '#000' }

function renderOverlay(props = {}) {
  const fullscreenRef = { current: document.createElement('div') }
  return render(
    <WalkOverlay
      onExit={() => {}}
      moveInputRef={{ current: { forward: 0, strafe: 0, run: false } }}
      lookInputRef={{ current: { dx: 0, dy: 0, zoom: 0, tap: null } }}
      color={COLOR}
      rooms={INITIAL_ROOMS}
      segmentsByLevel={[buildLevelSegments(INITIAL_ROOMS, 0, new Set())]}
      presenceRef={{ current: { active: false, x: 0, y: 0, z: 0, yaw: 0 } }}
      offset={[0, 0]}
      start={{ x: 4.97, z: 7.02, level: 0 }}
      entrance="entrance"
      fullscreenRef={fullscreenRef}
      {...props}
    />
  )
}

beforeEach(() => {
  HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => {}, set: () => true })
})

afterEach(() => {
  delete document.fullscreenEnabled
  delete document.fullscreenElement
})

describe('WalkOverlay', () => {
  it('has an Exit button that leaves the walk, and no line of instructions over the view', () => {
    const onExit = vi.fn()
    const { container } = renderOverlay({ onExit })
    expect(screen.queryByText(/to open or shut a door|Double-click|Esc to exit/)).toBeNull() // (the keys are in the Help)
    expect(container.textContent).not.toMatch(/Drag to look/)
    fireEvent.click(screen.getByRole('button', { name: 'Exit' }))
    expect(onExit).toHaveBeenCalled()
  })

  it('shows the room name, the map and the Map button', () => {
    renderOverlay()
    expect(screen.getByRole('status')).toHaveTextContent('Living Room')
    expect(screen.getByRole('group', { name: 'Map of this floor' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Map' })).toBeInTheDocument()
  })

  it('offers full screen only where the browser has it', () => {
    renderOverlay()
    expect(screen.queryByRole('button', { name: 'Full screen' })).toBeNull()
  })

  it('offers the Full screen button, with its key in the tooltip, where the browser has it', () => {
    Object.defineProperty(document, 'fullscreenEnabled', { value: true, configurable: true })
    const { unmount } = renderOverlay()
    expect(screen.getByRole('button', { name: 'Full screen' })).toHaveAttribute('title', 'Fill the screen with the walk (F)')
    unmount()
  })

  it('leaves full screen when the walk ends (it goes away)', () => {
    Object.defineProperty(document, 'fullscreenEnabled', { value: true, configurable: true })
    const exitFullscreen = vi.fn().mockResolvedValue(undefined)
    document.exitFullscreen = exitFullscreen
    const fullscreenRef = { current: document.createElement('div') }
    Object.defineProperty(document, 'fullscreenElement', { value: fullscreenRef.current, configurable: true })
    const { unmount } = renderOverlay({ fullscreenRef })
    unmount()
    expect(exitFullscreen).toHaveBeenCalled()
    delete document.exitFullscreen
  })
})
