// @vitest-environment jsdom
// The plan and the 3D view keep their words to labels, values and short status lines: the explaining lives in the Help (constants/helpMoved/views.js).
// This renders the controls over the plan and the 3D view, in their busiest states, and fails if any text node or tooltip runs past 100 characters.
// Not covered here (too heavy to render without a canvas): FloorPlanEditor and HouseViewer themselves, which were looked at in a real browser.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import LightControl from './LightControl'
import ViewsControl from './ViewsControl'
import FloorControls from './FloorControls'
import WallCutSlider from './WallCutSlider'
import RoofControl from './RoofControl'
import WalkOverlay from './WalkOverlay'
import EmptyPlanCard from '../editor/EmptyPlanCard'
import ShortcutsHelp from '../editor/ShortcutsHelp'
import PlanKey from '../editor/PlanKey'
import GridOptions from '../editor/GridOptions'
import { FurnitureSizeForm } from '../ui/PopupParts'
import useLightStore from '../../store/useLightStore'
import useShortcutsHelp from '../../store/useShortcutsHelp'
import { INITIAL_ROOMS } from '../../constants/initialLayout'
import { roofNote } from '../../constants/roof'
import { buildLevelSegments } from '../../utils/walkGeometry'
import { getColors } from '../../theme'

const LIMIT = 100
const color = getColors(false)

// every piece of text on screen in `root` (a text node, or a tooltip) that is longer than the limit
function tooManyWords(root = document.body) {
  const found = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent.replace(/\s+/g, ' ').trim()
    if (text.length > LIMIT) found.push(text)
  }
  root.querySelectorAll('[title]').forEach((el) => {
    if (el.getAttribute('title').length > LIMIT) found.push(el.getAttribute('title'))
  })
  return found
}

const POSE = { position: [12, 9, 14], target: [0, 3, 0] }
const HOUSE = { width: 13, depth: 8, height: 6.2 }

beforeEach(() => {
  localStorage.clear()
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
  HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => {}, set: () => true })
  useLightStore.setState({ time: null, shadows: true, night: false, off: [], scope: 'd1' })
})
afterEach(() => {
  cleanup()
  act(() => useShortcutsHelp.getState().hide())
})

describe('the controls over the plan and the 3D view', () => {
  it('Sun & lights, open with the sun set, no north, the roof off, dark mode on and the lights off, has no long text', () => {
    useLightStore.setState({ time: 8 * 60, night: false })
    render(<LightControl rooms={INITIAL_ROOMS} north={null} darkMode roofOn={false} color={color} />)
    fireEvent.click(screen.getByRole('button', { name: /Sun & lights/ }))
    expect(tooManyWords()).toEqual([])
    cleanup()
    useLightStore.setState({ time: 12 * 60, night: true })
    render(<LightControl rooms={INITIAL_ROOMS} north={30} darkMode={false} roofOn color={color} />)
    fireEvent.click(screen.getByRole('button', { name: /Sun & lights/ }))
    expect(tooManyWords()).toEqual([])
  })

  it('Views, open with nothing saved and with angles saved, has no long text', () => {
    const cameraRef = { current: { pose: () => POSE, goTo() {}, goToPreset() {}, goToBox() {} } }
    const room = { name: 'Kitchen', box: {}, at: {} }
    render(<ViewsControl cameraRef={cameraRef} house={HOUSE} room={null} scope="d1" color={color} />)
    fireEvent.click(screen.getByRole('button', { name: /Views/ }))
    expect(tooManyWords()).toEqual([])
    fireEvent.change(screen.getByLabelText('Name this angle'), { target: { value: 'Garden' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save angle' }))
    expect(screen.getByRole('button', { name: 'Garden' })).toBeInTheDocument()
    expect(tooManyWords()).toEqual([])
    cleanup()
    render(<ViewsControl cameraRef={cameraRef} house={HOUSE} room={room} scope="d1" color={color} />)
    fireEvent.click(screen.getByRole('button', { name: /Views/ }))
    expect(tooManyWords()).toEqual([])
  })

  it('the floor, wall and roof controls have no long text, even with the roof note showing', () => {
    const { container } = render(
      <>
        <FloorControls levels={3} viewUpTo={1} onViewUpTo={() => {}} only={false} onOnly={() => {}} spread={1} onSpread={() => {}} canSpread unit="m" color={color} />
        <WallCutSlider cutHeight={1.2} unit="m" onChange={() => {}} color={color} />
        {['lowered', 'floors', 'spread'].map((reason) => (
          <RoofControl key={reason} mode="terrace" onChange={() => {}} note={roofNote(reason)} color={color} />
        ))}
      </>
    )
    expect(tooManyWords(container)).toEqual([])
  })

  it('the walkthrough shows its buttons and the room name, with no line of instructions', () => {
    const segments = [buildLevelSegments(INITIAL_ROOMS, 0, new Set())]
    const { container } = render(
      <WalkOverlay
        onExit={() => {}}
        moveInputRef={{ current: { forward: 0, strafe: 0, run: false } }}
        lookInputRef={{ current: { dx: 0, dy: 0, zoom: 0, tap: null } }}
        color={{ ...color, accent: '#fd0', onAccent: '#000' }}
        rooms={INITIAL_ROOMS}
        segmentsByLevel={segments}
        presenceRef={{ current: { active: false, x: 0, y: 0, z: 0, yaw: 0 } }}
        offset={[0, 0]}
        start={{ x: 4.97, z: 7.02, level: 0 }}
        entrance="entrance"
        door={{ open: false, toggle() {} }}
        fullscreenRef={{ current: document.createElement('div') }}
      />
    )
    expect(tooManyWords(container)).toEqual([])
    expect(container.textContent).not.toMatch(/Drag to look|Click the floor|to open or shut/)
    expect(screen.getByRole('button', { name: 'Exit' })).toBeInTheDocument()
  })

  it('the empty plan card keeps its buttons and no paragraph', () => {
    const { container } = render(<EmptyPlanCard unit="ft" color={color} onAdd={() => {}} onUseSample={() => {}} />)
    expect(tooManyWords(container)).toEqual([])
    expect(container.querySelector('p')).toBeNull()
  })

  it('the keyboard list, the compass card, the grid choices and the furniture size form have no long text', () => {
    render(<ShortcutsHelp color={color} />)
    act(() => useShortcutsHelp.getState().show())
    expect(tooManyWords()).toEqual([])
    cleanup()
    const { container } = render(
      <>
        <PlanKey color={color} unit="ft" zoom={1} north={null} onNorth={() => {}} />
        <GridOptions color={color} unit="ft" step="medium" onStep={() => {}} />
        <FurnitureSizeForm item={{ id: 'a', type: 'split-ac', label: 'Split AC', x: 0, y: 0, width: 0.9, depth: 0.25, height: 0.3, rotation: 0 }} unit="m" color={color} onChange={() => {}} onDelete={() => {}} warning="In the way of the Main door." />
      </>
    )
    fireEvent.click(screen.getByRole('button', { name: 'Set which way north points' }))
    expect(tooManyWords(container)).toEqual([])
  })
})
