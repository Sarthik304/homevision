// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import PartShare from './PartShare'
import PlanLinkSheet from './PlanLinkSheet'
import useAuthStore from '../../store/useAuthStore'
import useDesignsStore from '../../store/useDesignsStore'
import useHouseStore from '../../store/useHouseStore'
import { packedPlanIn, unpackPlan } from '../../utils/planLink'
import { INITIAL_ROOMS } from '../../constants/initialLayout'
import { getColors } from '../../theme'

const color = getColors(false)
const KITCHEN = INITIAL_ROOMS.find((r) => r.name === 'Kitchen Dining')
const open = () => render(<PartShare name="Beach house" color={color} />)
const toggle = () => fireEvent.click(screen.getByRole('button', { name: /Share just one room or floor/ }))

beforeEach(() => {
  useAuthStore.setState({ user: null })
  useDesignsStore.setState({ activeDesignName: null, sharedDesign: null })
  useHouseStore.setState({ rooms: INITIAL_ROOMS, activeView: '2d', activeLevel: 0, selectedRoomIds: [], selectedRoomId: null, brief: 'Three of us, budget 40 lakh', plot: { x: 0, y: 0, width: 40, height: 40 } })
})
afterEach(() => vi.restoreAllMocks())

describe('PartShare', () => {
  it('is folded away until asked for, so the Share sheet is as it was', () => {
    open()
    expect(screen.getByRole('button', { name: /Share just one room or floor/ })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByLabelText(/Link for just this part/)).toBeNull()
    expect(screen.queryByRole('button', { name: /Download just this part/ })).toBeNull()
  })

  it('says what to do when nothing is picked on a one-floor plan', () => {
    open()
    toggle()
    expect(screen.getByText(/Nothing is picked yet/)).toHaveTextContent('click a room on the plan')
    expect(screen.queryByRole('button', { name: /Download just this part/ })).toBeNull()
  })

  it('makes a link with just the picked room, called "Part of …", with no plot and no brief, and says it is only part', async () => {
    useHouseStore.setState({ selectedRoomIds: [KITCHEN.id], selectedRoomId: KITCHEN.id })
    open()
    toggle()
    expect(screen.getByText(/This is only part of the plan/)).toBeInTheDocument()
    expect(screen.getByText(/This shares just "Kitchen Dining" \(1 room\)/)).toBeInTheDocument()
    const field = await screen.findByLabelText('Link for just this part')
    const plan = await unpackPlan(packedPlanIn(field.value))
    expect(plan.name).toBe('Part of Beach house: Kitchen Dining')
    expect(plan.rooms.map((r) => r.id)).toEqual([KITCHEN.id])
    expect(plan.plot).toBeNull()
    expect(plan.brief).toBeNull()
  })

  it('tells how many doors and windows into left-out rooms stay as plain openings', async () => {
    useHouseStore.setState({ selectedRoomIds: [KITCHEN.id], selectedRoomId: KITCHEN.id })
    open()
    toggle()
    await screen.findByLabelText('Link for just this part')
    expect(screen.getByText(/into rooms that are left out stay as plain openings/)).toBeInTheDocument()
  })

  it('saves the part as a file with the same wording, and says what it was saved as', async () => {
    useHouseStore.setState({ selectedRoomIds: [KITCHEN.id], selectedRoomId: KITCHEN.id })
    let blob = null
    URL.createObjectURL = vi.fn((b) => ((blob = b), 'blob:test'))
    URL.revokeObjectURL = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    open()
    toggle()
    fireEvent.click(screen.getByRole('button', { name: 'Download just this part as a file' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Saved as part-of-beach-house-kitchen-dining.homevision.json. It holds only this part of the plan.')
    const file = JSON.parse(await blob.text())
    expect(file.rooms).toHaveLength(1)
    expect(file.plot).toBeNull()
    expect(file.brief).toBeNull()
  })

  it('offers the floor on screen when there is more than one floor, and shares just that floor with its level kept', async () => {
    const attic = { ...KITCHEN, id: 'attic', name: 'Attic', level: 1, doors: [], windows: [], furniture: [] }
    useHouseStore.setState({ rooms: [...INITIAL_ROOMS, attic], activeLevel: 1 })
    open()
    toggle()
    expect(screen.queryByLabelText('What to share')).toBeNull() // (one choice: nothing to choose, it is just said)
    expect(screen.getByText(/This shares just level 1 \(1 room\)/)).toBeInTheDocument()
    const plan = await unpackPlan(packedPlanIn((await screen.findByLabelText('Link for just this part')).value))
    expect(plan.rooms.map((r) => [r.id, r.level])).toEqual([['attic', 1]])
  })

  it('lets the person choose between the picked room and the floor, and makes the link again', async () => {
    const attic = { ...KITCHEN, id: 'attic', name: 'Attic', level: 1, doors: [], windows: [], furniture: [] }
    useHouseStore.setState({ rooms: [...INITIAL_ROOMS, attic], activeLevel: 0, selectedRoomIds: [KITCHEN.id], selectedRoomId: KITCHEN.id })
    open()
    toggle()
    const select = screen.getByLabelText('What to share')
    expect(select).toHaveValue('selected')
    expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual(['Just Kitchen Dining', "Just the floor I'm looking at (Ground floor)"])
    await vi.waitFor(async () => expect((await unpackPlan(packedPlanIn(screen.getByLabelText('Link for just this part').value))).rooms).toHaveLength(1))
    fireEvent.change(select, { target: { value: 'floor' } })
    await vi.waitFor(async () => expect((await unpackPlan(packedPlanIn(screen.getByLabelText('Link for just this part').value))).rooms).toHaveLength(INITIAL_ROOMS.length))
  })

  it('says so when the part is too big for a link and points to the file', async () => {
    const noise = Array.from({ length: 6000 }, () => Math.random().toString(36).slice(2)).join('')
    useHouseStore.setState({ rooms: INITIAL_ROOMS.map((room) => (room.id === KITCHEN.id ? { ...room, name: noise } : room)), selectedRoomIds: [KITCHEN.id], selectedRoomId: KITCHEN.id })
    open()
    toggle()
    expect(await screen.findByText(/too big to fit in a link/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Download just this part as a file' })).toBeInTheDocument()
  })
})

describe('in the Share sheet', () => {
  it('does not change the whole-plan link or file buttons', async () => {
    useHouseStore.setState({ selectedRoomIds: [KITCHEN.id], selectedRoomId: KITCHEN.id })
    render(<PlanLinkSheet onClose={() => {}} onNeedAccount={() => {}} color={color} />)
    const whole = await screen.findByLabelText('Share link')
    expect((await unpackPlan(packedPlanIn(whole.value))).rooms).toHaveLength(INITIAL_ROOMS.length)
    expect(screen.getByRole('button', { name: 'Download the plan as a file' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Share just one room or floor/ })).toBeInTheDocument()
  })
})
