// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import SaveButton from './SaveButton'
import { getColors } from '../../theme'
import useHouseStore from '../../store/useHouseStore'
import useAuthStore from '../../store/useAuthStore'
import useDesignsStore from '../../store/useDesignsStore'
import useAutosaveStatus from '../../store/useAutosaveStatus'

const USER = { id: 'user-1', email: 'a@b.com' }
const color = getColors(false)
const saveCurrentDesign = vi.fn()
const ROOMS = [{ id: 1, name: 'Hall' }]

beforeEach(() => {
  useAutosaveStatus.setState({ kept: true, warned: false })
  saveCurrentDesign.mockReset()
  useHouseStore.setState({ rooms: ROOMS, north: null, cutHeight: null, plot: null, brief: null })
  useAuthStore.setState({ user: null })
  useDesignsStore.setState({ activeDesignId: null, savingDesign: false, saveError: null, savedAt: null, savedRooms: null, savedNorth: null, savedCutHeight: null, savedPlot: null, savedBrief: null, saveCurrentDesign })
})

describe('SaveButton signed out', () => {
  it('offers a free account, and asks the header to open the sign-up', () => {
    const onNeedAccount = vi.fn()
    render(<SaveButton color={color} onNeedAccount={onNeedAccount} />)

    fireEvent.click(screen.getByRole('button', { name: 'Save free — create account' }))

    expect(onNeedAccount).toHaveBeenCalledTimes(1)
    expect(saveCurrentDesign).not.toHaveBeenCalled()
  })

  it('says just Save on a phone, and says in its tooltip that the plan is on this device only', () => {
    render(<SaveButton color={color} compact onNeedAccount={() => {}} />)
    const button = screen.getByRole('button', { name: 'Save free — create account' })
    expect(button).toHaveTextContent(/^Save$/)
    expect(button.title).toBe('Saved on this device only. A free account keeps it online.')
  })
})

describe('SaveButton signed out: where the plan is kept', () => {
  it('says "Saved on this device" beside the button when the bar has room, and the same in one short tooltip', () => {
    render(<SaveButton color={color} note onNeedAccount={() => {}} />)
    expect(screen.getByRole('status')).toHaveTextContent('Saved on this device')
    expect(screen.getByRole('button', { name: 'Save free — create account' }).title).toMatch(/Saved on this device only/)
  })

  it('says nothing beside the button when the bar has no room for it', () => {
    render(<SaveButton color={color} onNeedAccount={() => {}} />)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('is honest when the browser will not keep the plan', () => {
    useAutosaveStatus.setState({ kept: false })
    render(<SaveButton color={color} note onNeedAccount={() => {}} />)
    expect(screen.getByRole('status')).toHaveTextContent('Not saved on this device')
    expect(screen.getByRole('button', { name: 'Save free — create account' }).title).toMatch(/closing this page would lose the plan/)
  })
})

describe('SaveButton signed in', () => {
  beforeEach(() => useAuthStore.setState({ user: USER }))

  it('saves the plan to the account, and says it has not been saved yet', () => {
    render(<SaveButton color={color} />)
    expect(screen.getByRole('status')).toHaveTextContent('Not saved yet')

    fireEvent.click(screen.getByRole('button', { name: /^Save/ }))

    expect(saveCurrentDesign).toHaveBeenCalledWith('user-1')
  })

  it('says Saving… while the save is on its way, and will not take a second click', () => {
    useDesignsStore.setState({ savingDesign: true })
    render(<SaveButton color={color} />)
    expect(screen.getByRole('status')).toHaveTextContent('Saving…')
    expect(screen.getByRole('button', { name: /^Save/ })).toBeDisabled()
  })

  it('says when it was saved, until the plan changes', () => {
    const at = new Date(2026, 11, 25, 14, 41).getTime()
    useDesignsStore.setState({ activeDesignId: 'd1', savedAt: at, savedRooms: ROOMS })
    render(<SaveButton color={color} />)
    expect(screen.getByRole('status')).toHaveTextContent(/^Saved \d/)
  })

  it('counts turning north as an unsaved change, since it is saved with the design', () => {
    useDesignsStore.setState({ activeDesignId: 'd1', savedAt: Date.now(), savedRooms: ROOMS, savedNorth: null })
    useHouseStore.setState({ north: null })
    const { rerender } = render(<SaveButton color={color} />)
    expect(screen.getByRole('status')).toHaveTextContent(/^Saved/)

    useHouseStore.setState({ north: 40 })
    rerender(<SaveButton color={color} />)
    expect(screen.getByRole('status')).toHaveTextContent('Unsaved changes')
  })

  it('counts marking, changing or taking away the plot as an unsaved change, since it is saved with the design', () => {
    useDesignsStore.setState({ activeDesignId: 'd1', savedAt: Date.now(), savedRooms: ROOMS, savedPlot: null })
    useHouseStore.setState({ plot: null })
    const { rerender } = render(<SaveButton color={color} />)
    expect(screen.getByRole('status')).toHaveTextContent(/^Saved/)

    useHouseStore.setState({ plot: { x: 0, y: 0, width: 9, height: 12 } })
    rerender(<SaveButton color={color} />)
    expect(screen.getByRole('status')).toHaveTextContent('Unsaved changes')

    useDesignsStore.setState({ savedPlot: { x: 0, y: 0, width: 9, height: 12 } }) // (saved: the same plot, though not the same object)
    useHouseStore.setState({ plot: { x: 0, y: 0, width: 9, height: 12 } })
    rerender(<SaveButton color={color} />)
    expect(screen.getByRole('status')).toHaveTextContent(/^Saved/)

    useHouseStore.setState({ plot: { x: 0, y: 0, width: 9, height: 13 } })
    rerender(<SaveButton color={color} />)
    expect(screen.getByRole('status')).toHaveTextContent('Unsaved changes')
    useHouseStore.setState({ plot: null })
    rerender(<SaveButton color={color} />)
    expect(screen.getByRole('status')).toHaveTextContent('Unsaved changes')
  })

  it('counts lowering the walls in 3D as an unsaved change, since it is saved with the design', () => {
    useDesignsStore.setState({ activeDesignId: 'd1', savedAt: Date.now(), savedRooms: ROOMS, savedCutHeight: null })
    useHouseStore.setState({ cutHeight: null })
    const { rerender } = render(<SaveButton color={color} />)
    expect(screen.getByRole('status')).toHaveTextContent(/^Saved/)

    useHouseStore.setState({ cutHeight: 1.2 })
    rerender(<SaveButton color={color} />)
    expect(screen.getByRole('status')).toHaveTextContent('Unsaved changes')
  })

  it('counts writing the brief for the architect as an unsaved change, since it is saved with the design, but not typing the same thing again', () => {
    useDesignsStore.setState({ activeDesignId: 'd1', savedAt: Date.now(), savedRooms: ROOMS, savedBrief: { mustHave: 'Parking' } })
    useHouseStore.setState({ brief: { mustHave: 'Parking' } })
    const { rerender } = render(<SaveButton color={color} />)
    expect(screen.getByRole('status')).toHaveTextContent(/^Saved/)

    useHouseStore.setState({ brief: { mustHave: 'Parking', budget: '40 lakh' } })
    rerender(<SaveButton color={color} />)
    expect(screen.getByRole('status')).toHaveTextContent('Unsaved changes')
  })

  it('goes back to "Unsaved changes" when the plan is edited after a save', async () => {
    useDesignsStore.setState({ activeDesignId: 'd1', savedAt: Date.now(), savedRooms: ROOMS })
    const { rerender } = render(<SaveButton color={color} />)
    expect(screen.getByRole('status')).toHaveTextContent(/^Saved/)

    useHouseStore.setState({ rooms: [{ ...ROOMS[0], name: 'Hallway' }] })
    rerender(<SaveButton color={color} />)

    expect(await screen.findByText('Unsaved changes')).toBeInTheDocument()
  })

  it('says why a save failed, and keeps the button ready to try again', () => {
    useDesignsStore.setState({ activeDesignId: 'd1', savedRooms: ROOMS, saveError: 'offline' })
    render(<SaveButton color={color} />)
    expect(screen.getByRole('status')).toHaveTextContent("Couldn't save")
    expect(screen.getByRole('button', { name: /^Save/ })).toHaveAttribute('title', 'offline')
    expect(screen.getByRole('button', { name: /^Save/ })).toBeEnabled()
  })

  it('on a phone, the button itself shows the state, since there is no room for words beside it', () => {
    useDesignsStore.setState({ activeDesignId: 'd1', savedRooms: ROOMS })
    render(<SaveButton color={color} compact />)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Save/ })).toHaveTextContent('Saved ✓')
  })
})
