// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import PlanLinkSheet from './PlanLinkSheet'
import useAuthStore from '../../store/useAuthStore'
import useDesignsStore from '../../store/useDesignsStore'
import useHouseStore from '../../store/useHouseStore'
import { packedPlanIn, unpackPlan } from '../../utils/planLink'
import { INITIAL_ROOMS } from '../../constants/initialLayout'
import { getColors } from '../../theme'
import { registerSvgSaver } from '../../utils/planExport'

const color = getColors(false)
const open = (props = {}) => render(<PlanLinkSheet onClose={() => {}} onNeedAccount={() => {}} color={color} {...props} />)

beforeEach(() => {
  useAuthStore.setState({ user: null })
  useDesignsStore.setState({ activeDesignName: null, sharedDesign: null })
  useHouseStore.setState({ rooms: INITIAL_ROOMS, activeView: '2d', brief: null, walking: false })
  Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } })
})
afterEach(() => {
  delete navigator.share
})

describe('PlanLinkSheet', () => {
  it('makes a link carrying the plan, for someone who is not signed in', async () => {
    open()
    const field = await screen.findByLabelText('Share link')
    const plan = await unpackPlan(packedPlanIn(field.value))
    expect(field.value.startsWith(`${window.location.origin}${window.location.pathname}#plan=`)).toBe(true)
    expect(plan.name).toBe('My floor plan')
    expect(plan.rooms).toHaveLength(INITIAL_ROOMS.length)
  })

  it('names the link after the design that is open', async () => {
    useDesignsStore.setState({ activeDesignName: 'Beach house' })
    open()
    const plan = await unpackPlan(packedPlanIn((await screen.findByLabelText('Share link')).value))
    expect(plan.name).toBe('Beach house')
    expect(screen.getByLabelText('Name shown with the link')).toHaveValue('Beach house')
  })

  it('makes the link again with the name that is typed', async () => {
    open()
    await screen.findByLabelText('Share link')
    fireEvent.change(screen.getByLabelText('Name shown with the link'), { target: { value: 'Mum and Dad flat' } })
    await vi.waitFor(async () => {
      const plan = await unpackPlan(packedPlanIn(screen.getByLabelText('Share link').value))
      expect(plan.name).toBe('Mum and Dad flat')
    })
  })

  it('copies it and confirms', async () => {
    open()
    await screen.findByLabelText('Share link')
    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }))
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(expect.stringContaining('#plan='))
    expect(await screen.findByText('Link copied')).toBeInTheDocument()
  })

  it('says plainly what a link like this cannot do', async () => {
    open()
    await screen.findByLabelText('Share link')
    expect(screen.getByText(/Changes you make later aren't in it/)).toBeInTheDocument()
    expect(screen.getByText(/can't be switched off once it's out/)).toBeInTheDocument()
  })

  it('offers an account only for keeping the plan and managing sharing later', async () => {
    const onNeedAccount = vi.fn()
    open({ onNeedAccount })
    await screen.findByLabelText('Share link') // the link is already there without one
    fireEvent.click(screen.getByRole('button', { name: 'Create a free account' }))
    expect(onNeedAccount).toHaveBeenCalled()
  })

  it('does not ask a signed-in person to create an account, but points to My designs', async () => {
    useAuthStore.setState({ user: { id: 'u', email: 'a@b.com' } })
    open()
    await screen.findByLabelText('Share link')
    expect(screen.queryByRole('button', { name: 'Create a free account' })).not.toBeInTheDocument()
    expect(screen.getByText(/use Share in My designs/)).toBeInTheDocument()
  })

  it('has nothing to share for a plan with no rooms', () => {
    useHouseStore.setState({ rooms: [] })
    open()
    expect(screen.getByText(/nothing to share yet/)).toBeInTheDocument()
    expect(screen.queryByLabelText('Share link')).not.toBeInTheDocument()
  })

  it('says so when the plan is too big for a link', async () => {
    const noise = Array.from({ length: 6000 }, () => Math.random().toString(36).slice(2)).join('')
    useHouseStore.setState({ rooms: INITIAL_ROOMS.map((room, i) => (i === 0 ? { ...room, name: noise } : room)) })
    open()
    expect(await screen.findByText(/too big to fit in a link/)).toBeInTheDocument()
    expect(screen.queryByLabelText('Share link')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create a free account' })).toBeInTheDocument()
  })
})

describe('keeping the plan as a file', () => {
  it('offers a download of the whole plan, named after the link\'s name', async () => {
    useDesignsStore.setState({ activeDesignName: 'Beach house' })
    let blob = null
    URL.createObjectURL = vi.fn((b) => ((blob = b), 'blob:test'))
    URL.revokeObjectURL = vi.fn()
    let fileName = null
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
      fileName = this.download
    })
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Download the plan as a file' }))

    expect(fileName).toBe('beach-house.homevision.json')
    const file = JSON.parse(await blob.text())
    expect(file).toMatchObject({ format: 'homevision-plan', name: 'Beach house' })
    expect(file.rooms).toHaveLength(INITIAL_ROOMS.length)
    click.mockRestore()
  })

  it('is not offered when there is nothing in the plan', () => {
    useHouseStore.setState({ rooms: [] })
    open()
    expect(screen.queryByRole('button', { name: 'Download the plan as a file' })).not.toBeInTheDocument()
  })
})


describe('saving the plan as a drawing', () => {
  let unregister = null
  afterEach(() => {
    unregister?.()
    unregister = null
  })

  it('asks the editor for the drawing and says what it was saved as', async () => {
    const save = vi.fn().mockResolvedValue({ ok: true, name: 'beach-house.svg' })
    unregister = registerSvgSaver(save)
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Download as a drawing (SVG)' }))
    expect(await screen.findByText('Saved as beach-house.svg.')).toBeInTheDocument()
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('says plainly when it could not be made', async () => {
    unregister = registerSvgSaver(async () => ({ ok: false, reason: 'failed' }))
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Download as a drawing (SVG)' }))
    expect(await screen.findByText(/Couldn't make the drawing/)).toBeInTheDocument()
  })

  it('is switched off in 3D, and says to go to the 2D plan', async () => {
    useHouseStore.setState({ activeView: '3d' })
    open()
    expect(await screen.findByRole('button', { name: 'Download as a drawing (SVG)' })).toBeDisabled()
    expect(screen.getByText('Switch to the 2D plan to save it as a drawing.')).toBeInTheDocument()
  })

  it('says it has the floor being looked at only when the house has more than one', async () => {
    open()
    await screen.findByLabelText('Share link')
    expect(screen.queryByText(/It has the floor you are looking at/)).not.toBeInTheDocument()
    cleanup()
    useHouseStore.setState({ rooms: [...INITIAL_ROOMS, { ...INITIAL_ROOMS[0], id: 999, level: 1 }] })
    open()
    expect(await screen.findByText(/It has the floor you are looking at/)).toBeInTheDocument()
  })

  it('is not offered when there is nothing in the plan', () => {
    useHouseStore.setState({ rooms: [] })
    open()
    expect(screen.queryByRole('button', { name: 'Download as a drawing (SVG)' })).not.toBeInTheDocument()
  })
})

describe('saving the plan for CAD', () => {
  let blob = null
  let fileName = null
  beforeEach(() => {
    blob = null
    fileName = null
    URL.createObjectURL = vi.fn((b) => ((blob = b), 'blob:test'))
    URL.revokeObjectURL = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
      fileName = this.download
    })
  })
  afterEach(() => {
    vi.restoreAllMocks()
    useHouseStore.setState({ activeLevel: 0 })
  })

  const twoFloors = () => [...INITIAL_ROOMS, { ...INITIAL_ROOMS[0], id: 999, name: 'Attic', level: 1 }]

  it('saves the floor as a .dxf file named after the plan, and says what it was saved as', async () => {
    useDesignsStore.setState({ activeDesignName: 'Beach house' })
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Download for CAD (DXF)' }))
    expect(await screen.findByText('Saved as beach-house.dxf.')).toBeInTheDocument()
    expect(fileName).toBe('beach-house.dxf')
    const text = await blob.text()
    expect(text.startsWith('0\r\nSECTION')).toBe(true)
    expect(text).toContain('Living Room')
    expect(text.trimEnd().endsWith('EOF')).toBe(true)
  })

  it('says in a sentence what it is, and sits right below the SVG button', async () => {
    open()
    const svg = await screen.findByRole('button', { name: 'Download as a drawing (SVG)' })
    const cad = screen.getByRole('button', { name: 'Download for CAD (DXF)' })
    expect(svg.compareDocumentPosition(cad) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByText(/a file for CAD programs such as AutoCAD/)).toBeInTheDocument()
    expect(cad.style.minHeight).toBe('44px') // (a touch target)
  })

  it('works from the 3D view too, which the SVG does not', async () => {
    useHouseStore.setState({ activeView: '3d' })
    open()
    const button = await screen.findByRole('button', { name: 'Download for CAD (DXF)' })
    expect(button).toBeEnabled()
    fireEvent.click(button)
    expect(await screen.findByText('Saved as my-floor-plan.dxf.')).toBeInTheDocument()
  })

  it('has no choice of floor for a one-floor house', async () => {
    open()
    await screen.findByLabelText('Share link')
    expect(screen.queryByLabelText('Which floor to save')).not.toBeInTheDocument()
  })

  it('offers a choice of floor for a house with more, starting at the floor being looked at, and saves the one chosen', async () => {
    useHouseStore.setState({ rooms: twoFloors(), activeLevel: 1 })
    open()
    const choice = await screen.findByLabelText('Which floor to save')
    expect(choice).toHaveValue('1')
    expect([...choice.options].map((o) => o.textContent)).toEqual(['Ground floor', 'Level 1'])
    fireEvent.click(screen.getByRole('button', { name: 'Download for CAD (DXF)' }))
    expect(await screen.findByText('Saved as my-floor-plan-level-1.dxf.')).toBeInTheDocument()
    expect(await blob.text()).toContain('My floor plan - Level 1')

    fireEvent.change(choice, { target: { value: '0' } })
    expect(screen.queryByText(/Saved as/)).not.toBeInTheDocument() // (what it said was about the other floor)
    fireEvent.click(screen.getByRole('button', { name: 'Download for CAD (DXF)' }))
    expect(await screen.findByText('Saved as my-floor-plan-ground-floor.dxf.')).toBeInTheDocument()
    const ground = await blob.text()
    expect(ground).toContain('Living Room')
    expect(ground).not.toContain('Attic')
  })

  it('says so when the floor chosen has no rooms on it, and saves nothing', async () => {
    useHouseStore.setState({ rooms: [INITIAL_ROOMS[0], { ...INITIAL_ROOMS[0], id: 998, level: 2 }], activeLevel: 0 })
    open()
    fireEvent.change(await screen.findByLabelText('Which floor to save'), { target: { value: '1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Download for CAD (DXF)' }))
    expect(await screen.findByText('There is nothing on this floor to save yet.')).toBeInTheDocument()
    expect(blob).toBeNull()
  })

  it('says plainly when it could not be made', async () => {
    URL.createObjectURL = vi.fn(() => {
      throw new Error('no memory')
    })
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Download for CAD (DXF)' }))
    expect(await screen.findByText(/Couldn't make the CAD file/)).toBeInTheDocument()
  })

  it('is not offered when there is nothing in the plan', () => {
    useHouseStore.setState({ rooms: [] })
    open()
    expect(screen.queryByRole('button', { name: 'Download for CAD (DXF)' })).not.toBeInTheDocument()
  })

  it('saves the shopping list and quantities as a spreadsheet named after the plan, with a Price column to fill in', async () => {
    useDesignsStore.setState({ activeDesignName: 'Beach house' })
    open()
    const button = await screen.findByRole('button', { name: 'Download the shopping list (spreadsheet)' })
    expect(button.style.minHeight).toBe('44px')
    fireEvent.click(button)
    expect(await screen.findByText('Saved as beach-house-quantities.csv.')).toBeInTheDocument()
    expect(fileName).toBe('beach-house-quantities.csv')
    const text = await blob.text()
    expect(text.replace(/^\uFEFF/, '').startsWith('Section,Group,Item,Size,Colour,Details,Quantity,Unit,Price\r\n')).toBe(true)
    expect(text).toContain('Living Room')
  })
})

describe('the brief for the architect', () => {
  const BRIEF = { adults: 2, mustHave: 'A pooja room', budget: '40 to 50 lakh' }

  it('offers to put the brief in the link only when there is one, and puts it in by default', async () => {
    const { unmount } = open()
    await screen.findByLabelText('Share link')
    expect(screen.queryByLabelText(/Put my brief for the architect in the link/)).not.toBeInTheDocument()
    unmount()
    useHouseStore.setState({ brief: BRIEF })
    open()
    const box = await screen.findByLabelText(/Put my brief for the architect in the link/)
    expect(box).toBeChecked()
    await vi.waitFor(async () => expect((await unpackPlan(packedPlanIn(screen.getByLabelText('Share link').value))).brief).toEqual(BRIEF))
  })

  it('leaves the brief out of the link when that is switched off, and says anyone with the link can read it', async () => {
    useHouseStore.setState({ brief: BRIEF })
    open()
    const box = await screen.findByLabelText(/Put my brief for the architect in the link/)
    expect(screen.getByText(/Anyone with the link can read it/)).toBeInTheDocument()
    fireEvent.click(box)
    await vi.waitFor(async () => expect((await unpackPlan(packedPlanIn(screen.getByLabelText('Share link').value))).brief).toBeNull())
    fireEvent.click(box)
    await vi.waitFor(async () => expect((await unpackPlan(packedPlanIn(screen.getByLabelText('Share link').value))).brief).toEqual(BRIEF))
  })

  it('keeps the brief in the file it downloads, which is the plan\'s backup', async () => {
    useHouseStore.setState({ brief: BRIEF })
    let blob = null
    URL.createObjectURL = vi.fn((b) => ((blob = b), 'blob:test'))
    URL.revokeObjectURL = vi.fn()
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Download the plan as a file' }))
    expect(JSON.parse(await blob.text()).brief).toEqual(BRIEF)
    click.mockRestore()
  })

  it('offers the plan pack, and says plainly when the browser blocks its window', async () => {
    vi.spyOn(window, 'open').mockReturnValue(null)
    open()
    fireEvent.click(await screen.findByRole('button', { name: /Plan pack for my architect/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Your browser blocked the new window. Allow pop-ups for this site, then try again.')
    window.open.mockRestore()
  })
})
