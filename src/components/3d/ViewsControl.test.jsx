// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import ViewsControl from './ViewsControl'
import { getColors } from '../../theme'
import { readViews, emptyViews, saveView, writeViews } from '../../utils/savedViews'

const color = getColors(false)
const HOUSE = { width: 13, depth: 8, height: 6.2 }
const POSE = { position: [12.3, 9, 14.1], target: [0, 3, 0] }

let camera
const show = (props) => {
  camera = { pose: vi.fn(() => POSE), goTo: vi.fn(), goToPreset: vi.fn(), goToBox: vi.fn() }
  const cameraRef = { current: camera }
  const utils = render(<ViewsControl cameraRef={cameraRef} house={HOUSE} room={null} scope="d1" color={color} {...props} />)
  return { ...utils, cameraRef }
}
const openIt = () => fireEvent.click(screen.getByRole('button', { name: /Views/ }))
const panel = () => screen.getByRole('group', { name: 'Camera views' })
const asTouch = (touch) => {
  window.matchMedia = vi.fn((query) => ({ matches: touch && /pointer: coarse/.test(query) && !/orientation/.test(query), addEventListener() {}, removeEventListener() {} }))
}

beforeEach(() => {
  localStorage.clear()
  asTouch(false)
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('the Views button', () => {
  it('is closed to begin with, and opens and closes the panel', () => {
    show()
    const button = screen.getByRole('button', { name: /Views/ })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('group', { name: 'Camera views' })).toBeNull()
    fireEvent.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(panel()).toBeInTheDocument()
    fireEvent.click(button)
    expect(screen.queryByRole('group', { name: 'Camera views' })).toBeNull()
  })

  it('closes with Escape, with the little ×, and when you press anywhere else, and keeps the focus on the button', () => {
    show()
    openIt()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('group', { name: 'Camera views' })).toBeNull()
    expect(screen.getByRole('button', { name: /Views/ })).toHaveFocus()
    openIt()
    fireEvent.click(within(panel()).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('group', { name: 'Camera views' })).toBeNull()
    openIt()
    fireEvent.pointerDown(document.body)
    expect(screen.queryByRole('group', { name: 'Camera views' })).toBeNull()
    openIt()
    fireEvent.pointerDown(within(panel()).getByText('Your angles'))
    expect(panel()).toBeInTheDocument()
  })

  it('has 44 px buttons on a touch screen', () => {
    show()
    expect(screen.getByRole('button', { name: /Views/ }).closest('[data-roomy]')).not.toBeNull()
  })
})

describe('the ready-made views', () => {
  it('are Corner, Top, Front and Side, and send the camera to the one chosen, with the house to frame', () => {
    show()
    openIt()
    ;['Corner', 'Top', 'Front', 'Side'].forEach((name) => fireEvent.click(within(panel()).getByRole('button', { name })))
    expect(camera.goToPreset.mock.calls.map(([key]) => key)).toEqual(['corner', 'top', 'front', 'side'])
    expect(camera.goToPreset).toHaveBeenLastCalledWith('side', HOUSE)
  })

  it('stay open on a computer, to try one after another, and fold away on a touch screen so they do not hide what they show', () => {
    show()
    openIt()
    fireEvent.click(within(panel()).getByRole('button', { name: 'Top' }))
    expect(panel()).toBeInTheDocument()
    cleanup()
    asTouch(true)
    show()
    openIt()
    fireEvent.click(within(panel()).getByRole('button', { name: 'Top' }))
    expect(screen.queryByRole('group', { name: 'Camera views' })).toBeNull()
  })

  it('offer the selected room, named, and look at it from above', () => {
    const room = { name: 'Kitchen', box: { width: 4, depth: 3, height: 3 }, at: [1, 0, 2] }
    show({ room })
    openIt()
    fireEvent.click(within(panel()).getByRole('button', { name: 'Look at Kitchen' }))
    expect(camera.goToBox).toHaveBeenCalledWith(room.box, room.at)
  })

  it('say to click a room first when none is selected, and cannot be pressed', () => {
    show()
    openIt()
    const button = within(panel()).getByRole('button', { name: 'Click a room to look at it' })
    expect(button).toBeDisabled()
    fireEvent.click(button)
    expect(camera.goToBox).not.toHaveBeenCalled()
  })
})

describe('saving an angle', () => {
  const type = (text) => fireEvent.change(within(panel()).getByLabelText(/then save it/), { target: { value: text } })
  const save = () => fireEvent.click(within(panel()).getByRole('button', { name: 'Save angle' }))

  it('says there is nothing saved yet, and suggests a name', () => {
    show()
    openIt()
    expect(within(panel()).getByText('You have not saved any angles yet.')).toBeInTheDocument()
    expect(within(panel()).getByLabelText(/then save it/)).toHaveAttribute('placeholder', 'Angle 1')
  })

  it('keeps where the camera is under the name typed, lists it, tells the person, and keeps it in this browser for this design', () => {
    show()
    openIt()
    type('Kitchen from the garden')
    save()
    expect(within(panel()).getByRole('button', { name: 'Kitchen from the garden' })).toBeInTheDocument()
    expect(within(panel()).getByRole('status')).toHaveTextContent('Saved “Kitchen from the garden”.')
    expect(within(panel()).getByLabelText(/then save it/)).toHaveValue('')
    expect(readViews('d1').list).toMatchObject([{ name: 'Kitchen from the garden', position: [12.3, 9, 14.1], target: [0, 3, 0] }])
    expect(readViews('d2').list).toEqual([])
  })

  it('uses the next "Angle n" when no name is typed, and saves with Enter', () => {
    show()
    openIt()
    fireEvent.keyDown(within(panel()).getByLabelText(/then save it/), { key: 'Enter' })
    expect(within(panel()).getByRole('button', { name: 'Angle 1' })).toBeInTheDocument()
    save()
    expect(within(panel()).getByRole('button', { name: 'Angle 2' })).toBeInTheDocument()
  })

  it('goes back to a saved angle with one tap', () => {
    show()
    openIt()
    type('Front door')
    save()
    fireEvent.click(within(panel()).getByRole('button', { name: 'Front door' }))
    expect(camera.goTo).toHaveBeenCalledWith(expect.objectContaining({ name: 'Front door', position: [12.3, 9, 14.1], target: [0, 3, 0] }))
  })

  it('moves an angle of the same name rather than listing it twice', () => {
    show()
    openIt()
    type('Front door')
    save()
    type('front door')
    save()
    expect(within(panel()).getAllByRole('listitem')).toHaveLength(1)
    expect(within(panel()).getByRole('status')).toHaveTextContent('Moved “front door” to this angle.')
  })

  it('comes back after the page is opened again, and shows the angles of the design that is open', () => {
    writeViews('d1', saveView(emptyViews(), 'Kept', POSE).views)
    const { rerender, cameraRef } = show()
    openIt()
    expect(within(panel()).getByRole('button', { name: 'Kept' })).toBeInTheDocument()
    rerender(<ViewsControl cameraRef={cameraRef} house={HOUSE} room={null} scope="d2" color={color} />)
    expect(within(panel()).queryByRole('button', { name: 'Kept' })).toBeNull()
    expect(within(panel()).getByText('You have not saved any angles yet.')).toBeInTheDocument()
  })

  it('stops at ten and says so, instead of failing quietly', () => {
    let views = emptyViews()
    for (let n = 1; n <= 10; n += 1) views = saveView(views, `View ${n}`, POSE).views
    writeViews('d1', views)
    show()
    openIt()
    expect(within(panel()).getByRole('status')).toHaveTextContent('You can keep 10 angles. Remove one to save another.')
    type('Eleventh')
    save()
    expect(within(panel()).queryByRole('button', { name: 'Eleventh' })).toBeNull()
    expect(readViews('d1').list).toHaveLength(10)
  })

  it('still works, and says it will not be kept, when the browser refuses to store it', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full')
    })
    show()
    openIt()
    type('Garden')
    save()
    expect(within(panel()).getByRole('button', { name: 'Garden' })).toBeInTheDocument()
    expect(within(panel()).getByRole('status')).toHaveTextContent(/lasts only until you close the page/)
  })

  it('does nothing when the 3D view is not ready to say where the camera is', () => {
    const { cameraRef } = show()
    cameraRef.current = null
    openIt()
    save()
    expect(within(panel()).queryAllByRole('listitem')).toHaveLength(0)
  })
})

describe('the saved angles', () => {
  const withTwo = () => {
    let views = saveView(emptyViews(), 'Front door', POSE, () => 'a').views
    views = saveView(views, 'Garden', POSE, () => 'b').views
    writeViews('d1', views)
  }

  it('can be removed, and say so', () => {
    withTwo()
    show()
    openIt()
    fireEvent.click(within(panel()).getByRole('button', { name: 'Remove the angle “Front door”' }))
    expect(within(panel()).queryByRole('button', { name: 'Front door' })).toBeNull()
    expect(within(panel()).getByRole('status')).toHaveTextContent('Removed “Front door”.')
    expect(readViews('d1').list.map((v) => v.name)).toEqual(['Garden'])
  })

  it('can be starred for the plan pack, one at a time, and un-starred', () => {
    withTwo()
    show()
    openIt()
    const star = (name) => within(panel()).getByRole('button', { name: `Use “${name}” for the 3D picture in the plan pack` })
    expect(star('Front door')).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(star('Front door'))
    expect(star('Front door')).toHaveAttribute('aria-pressed', 'true')
    expect(within(panel()).getByRole('status')).toHaveTextContent('The plan pack will draw its 3D picture from “Front door”.')
    expect(readViews('d1').pack).toBe('a')
    fireEvent.click(star('Garden'))
    expect(star('Front door')).toHaveAttribute('aria-pressed', 'false')
    expect(star('Garden')).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(star('Garden'))
    expect(readViews('d1').pack).toBeNull()
    expect(within(panel()).getByRole('status')).toHaveTextContent('The plan pack will use the view on screen.')
  })
})
