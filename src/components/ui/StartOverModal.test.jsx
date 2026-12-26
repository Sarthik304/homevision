// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react'
import StartOverModal from './StartOverModal'
import useAuthStore from '../../store/useAuthStore'
import useDesignsStore from '../../store/useDesignsStore'
import useHouseStore from '../../store/useHouseStore'
import { INITIAL_ROOMS } from '../../constants/initialLayout'
import { getColors } from '../../theme'

const color = getColors(false)

beforeEach(() => {
  useHouseStore.setState({ rooms: INITIAL_ROOMS, plot: null, unit: 'ft' })
  useAuthStore.setState({ user: null })
  useDesignsStore.setState({ activeDesignId: null, activeDesignName: null, savedRooms: null })
})
afterEach(() => vi.restoreAllMocks())

describe('StartOverModal', () => {
  const show = (props = {}) => render(<StartOverModal onClose={() => {}} onSample={() => {}} onBlank={() => {}} color={color} {...props} />)

  it('offers a blank plan and the sample home, and says saved designs are safe', () => {
    show()
    expect(screen.getByRole('button', { name: /A blank plan/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /The sample home/ })).toBeInTheDocument()
    expect(screen.getByText(/Designs saved to your account are not touched/)).toBeInTheDocument()
  })

  it('says the blank plan comes with a plot of the usual size, in the unit of the plan', () => {
    show()
    expect(screen.getByText(/An empty plot, 30 × 40 ft to start with/)).toBeInTheDocument()
    cleanup()
    useHouseStore.setState({ unit: 'm' })
    show()
    expect(screen.getByText(/An empty plot, 9 × 12 m to start with/)).toBeInTheDocument()
  })

  it('counts the plot as part of what is saved: a plot set since the last save is lost by starting over', () => {
    useAuthStore.setState({ user: { id: 'u1' } })
    useDesignsStore.setState({ activeDesignId: 'd1', activeDesignName: 'Mine', savedRooms: INITIAL_ROOMS, savedNorth: null, savedCutHeight: null, savedPlot: null })
    show()
    expect(screen.getByText(/saved in your account as “Mine”/)).toBeInTheDocument()
    cleanup()
    useHouseStore.setState({ plot: { x: 0, y: 0, width: 9, height: 12 } })
    show()
    expect(screen.getByText(/Changes since your last save will be lost/)).toBeInTheDocument()
  })

  it('starts the choice that is tapped, and only that one', () => {
    const onBlank = vi.fn()
    const onSample = vi.fn()
    show({ onBlank, onSample })
    fireEvent.click(screen.getByRole('button', { name: /A blank plan/ }))
    expect(onBlank).toHaveBeenCalledTimes(1)
    expect(onSample).not.toHaveBeenCalled()
  })

  it('can be cancelled', () => {
    const onClose = vi.fn()
    show({ onClose })
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalled()
  })
})

describe('StartOverModal: what will be lost', () => {
  const show = () => render(<StartOverModal onClose={() => {}} onSample={() => {}} onBlank={() => {}} color={color} />)

  it('names the plan that goes, and says a signed-out plan is only in this browser', () => {
    show()
    expect(screen.getByText(/This replaces your plan \(14 rooms\) and clears undo\. It is kept only in this browser, so it will be gone\. A free account keeps it safe\./)).toBeInTheDocument()
  })

  it('counts floors when there is more than one, and one room as a room', () => {
    useHouseStore.setState({ rooms: [{ ...INITIAL_ROOMS[0], level: 0 }, { ...INITIAL_ROOMS[1], level: 1 }] })
    show()
    expect(screen.getByText(/\(2 rooms on 2 floors\)/)).toBeInTheDocument()
  })

  it('says a design saved in the account can be opened again, naming it', () => {
    useAuthStore.setState({ user: { id: 'u1' } })
    useDesignsStore.setState({ activeDesignId: 'd1', activeDesignName: 'Flat', savedRooms: INITIAL_ROOMS })
    show()
    expect(screen.getByText(/It is saved in your account as “Flat”, so you can open it again\./)).toBeInTheDocument()
  })

  it('warns about changes since the last save, and about a plan never saved', () => {
    useAuthStore.setState({ user: { id: 'u1' } })
    useDesignsStore.setState({ activeDesignId: 'd1', activeDesignName: 'Flat', savedRooms: [] })
    const { unmount } = show()
    expect(screen.getByText(/Changes since your last save will be lost\./)).toBeInTheDocument()
    unmount()
    useDesignsStore.setState({ activeDesignId: null, activeDesignName: null, savedRooms: null })
    show()
    expect(screen.getByText(/It isn't saved to your account yet, so it will be gone\./)).toBeInTheDocument()
  })

  it('has nothing to warn about, or to copy, for an empty plan', () => {
    useHouseStore.setState({ rooms: [] })
    show()
    expect(screen.getByText(/The plan is empty, so nothing is lost\./)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Copy a link to this plan first/ })).not.toBeInTheDocument()
  })
})

describe('StartOverModal: a link to the plan first', () => {
  const show = () => render(<StartOverModal onClose={() => {}} onSample={() => {}} onBlank={() => {}} color={color} />)

  it('copies a link that carries the plan, and says how to bring the plan back', async () => {
    const writeText = vi.fn().mockResolvedValue()
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    show()
    fireEvent.click(screen.getByRole('button', { name: /Copy a link to this plan first/ }))
    await waitFor(() => expect(screen.getByText(/Link copied\. To bring this plan back, paste it into Open design\./)).toBeInTheDocument())
    expect(writeText).toHaveBeenCalledTimes(1)
    expect(writeText.mock.calls[0][0]).toMatch(/#plan=1\./)
  })

  it('shows the link, selected, when the browser will not copy it', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockRejectedValue(new Error('no')) }, configurable: true })
    show()
    fireEvent.click(screen.getByRole('button', { name: /Copy a link to this plan first/ }))
    const field = await screen.findByLabelText('Link to this plan')
    expect(field.value).toMatch(/#plan=1\./)
    expect(screen.getByText(/Couldn't copy by itself/)).toBeInTheDocument()
  })

  it('does not stop the start itself: the choices stay there after a link is made', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockResolvedValue() }, configurable: true })
    const onBlank = vi.fn()
    render(<StartOverModal onClose={() => {}} onSample={() => {}} onBlank={onBlank} color={color} />)
    fireEvent.click(screen.getByRole('button', { name: /Copy a link to this plan first/ }))
    await screen.findByText(/Link copied/)
    fireEvent.click(screen.getByRole('button', { name: /A blank plan/ }))
    expect(onBlank).toHaveBeenCalledTimes(1)
  })
})

describe('StartOverModal: a plan of your own that no account has', () => {
  const mine = [{ id: 'm1', name: 'My study', x: 0, y: 0, width: 4, height: 3 }]
  beforeEach(() => useHouseStore.setState({ rooms: mine }))
  afterEach(() => useHouseStore.setState({ rooms: INITIAL_ROOMS }))
  const show = (props = {}) => render(<StartOverModal onClose={() => {}} onSample={() => {}} onBlank={() => {}} color={color} {...props} />)

  it('signed out: offers a free account first, which hands over to the sign-up', () => {
    const onNeedAccount = vi.fn()
    show({ onNeedAccount })
    fireEvent.click(screen.getByRole('button', { name: 'Save it to a free account first' }))
    expect(onNeedAccount).toHaveBeenCalledTimes(1)
  })

  it('signed out, with the sample home nobody changed: nothing to rescue, so no such offer', () => {
    useHouseStore.setState({ rooms: INITIAL_ROOMS })
    show({ onNeedAccount: () => {} })
    expect(screen.queryByRole('button', { name: 'Save it to a free account first' })).not.toBeInTheDocument()
  })

  it('signed in: saves it to the account first, and says so', async () => {
    const saveCurrentDesign = vi.fn(async () => (useDesignsStore.setState({ savedRooms: mine }), true))
    useAuthStore.setState({ user: { id: 'u1' } })
    useDesignsStore.setState({ saveCurrentDesign })
    show()
    fireEvent.click(screen.getByRole('button', { name: 'Save it to my account first' }))
    expect(await screen.findByText('Saved to your account. You can open it again from My designs.')).toBeInTheDocument()
    expect(saveCurrentDesign).toHaveBeenCalledWith('u1')
    expect(screen.queryByRole('button', { name: 'Save it to my account first' })).not.toBeInTheDocument()
  })

  it('signed in: says plainly when that save did not work, and the choices are still there', async () => {
    useAuthStore.setState({ user: { id: 'u1' } })
    useDesignsStore.setState({ saveCurrentDesign: vi.fn().mockResolvedValue(false) })
    show()
    fireEvent.click(screen.getByRole('button', { name: 'Save it to my account first' }))
    expect(await screen.findByText(/Couldn’t save it just now\. Your plan is still here\./)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /A blank plan/ })).toBeInTheDocument()
  })
})
