// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react'
import KeepPlanPrompt from './KeepPlanPrompt'
import useAuthStore from '../../store/useAuthStore'
import useDesignsStore from '../../store/useDesignsStore'
import useHouseStore from '../../store/useHouseStore'
import usePlanPromptStore from '../../store/usePlanPromptStore'
import useToastStore from '../../store/useToastStore'
import { INITIAL_ROOMS } from '../../constants/initialLayout'

// No Supabase here at all: the designs store's actions are stand-ins, so no account is touched.
const USER = { id: 'user-1', email: 'me@example.com' }
const mine = [
  { id: 'r1', name: 'My study', x: 0, y: 0, width: 4, height: 3 },
  { id: 'r2', name: 'My hall', x: 4, y: 0, width: 3, height: 3 },
]
const SAVED = { id: 'd1', name: 'Old flat', updated_at: '2026-01-01T00:00:00Z', is_public: false }

let saveCurrentDesign
beforeEach(() => {
  saveCurrentDesign = vi.fn(async () => {
    useDesignsStore.setState({ activeDesignId: 'new', activeDesignName: 'Untitled design', savedRooms: useHouseStore.getState().rooms })
    return true
  })
  usePlanPromptStore.setState({ intent: null })
  useAuthStore.setState({ user: USER, initializing: false })
  useHouseStore.setState({ rooms: mine, north: null, cutHeight: null, darkMode: false, unit: 'm' })
  useToastStore.setState({ toast: null })
  useDesignsStore.setState({
    designs: [],
    plans: {},
    loadingDesigns: false,
    designsLoadFailed: false,
    savingDesign: false,
    saveError: null,
    designsError: null,
    activeDesignId: null,
    activeDesignName: null,
    sharedDesign: null,
    savedRooms: null,
    savedNorth: null,
    savedCutHeight: null,
    fetchDesigns: vi.fn(),
    loadPlans: vi.fn(),
    saveCurrentDesign,
  })
})

const comeIn = (intent) => act(() => usePlanPromptStore.getState().ask(intent))
const keepButton = () => screen.getByRole('button', { name: 'Keep working on this plan and save it to your account' })

describe('someone has signed in with a plan on screen (they only signed in)', () => {
  it('says the plan is still there and nothing was replaced, and makes saving it the main choice', () => {
    render(<KeepPlanPrompt />)
    expect(screen.queryByRole('button', { name: /Keep working/ })).not.toBeInTheDocument()
    comeIn('ask')
    expect(screen.getByText('Your plan is still here')).toBeInTheDocument()
    expect(screen.getByText(/Your plan \(2 rooms\) is still on your screen, just as you left it\. Nothing has been replaced\./)).toBeInTheDocument()
    expect(screen.getByText('me@example.com')).toBeInTheDocument()
    expect(keepButton()).toHaveFocus()
    expect(saveCurrentDesign).not.toHaveBeenCalled()
  })

  it('has nothing to open for someone with no saved designs, but does have Not now', () => {
    render(<KeepPlanPrompt />)
    comeIn('ask')
    expect(screen.queryByRole('button', { name: 'Open a saved design instead' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Not now' })).toBeInTheDocument()
  })

  it('saves the plan to the account when asked, says so, and leaves the plan as it was', async () => {
    render(<KeepPlanPrompt />)
    comeIn('ask')
    fireEvent.click(keepButton())
    await waitFor(() => expect(screen.queryByText('Your plan is still here')).not.toBeInTheDocument())
    expect(saveCurrentDesign).toHaveBeenCalledWith('user-1')
    expect(useToastStore.getState().toast.message).toBe('Saved to your account as “Untitled design”. You can rename it in My designs.')
    expect(useHouseStore.getState().rooms).toBe(mine)
  })

  it('shows Saving… while it saves', async () => {
    let finish
    saveCurrentDesign.mockImplementation(() => new Promise((resolve) => (finish = resolve)))
    render(<KeepPlanPrompt />)
    comeIn('ask')
    fireEvent.click(keepButton())
    expect(await screen.findByRole('button', { name: 'Saving…' })).toBeDisabled()
    await act(async () => finish(true))
  })

  it('says plainly when it could not save, keeps the plan, and offers to try again', async () => {
    saveCurrentDesign.mockImplementationOnce(async () => (useDesignsStore.setState({ saveError: 'Failed to fetch' }), false))
    render(<KeepPlanPrompt />)
    comeIn('ask')
    fireEvent.click(keepButton())

    expect(await screen.findByText('Your plan is not saved yet')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('We couldn’t save it just now. Your plan is safe: it is still on your screen and kept in this browser.')
    expect(screen.getByRole('alert')).toHaveTextContent('Details: Failed to fetch')
    expect(useHouseStore.getState().rooms).toBe(mine)
    expect(useToastStore.getState().toast).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Try again' })) // (the second answer is a success)
    await waitFor(() => expect(screen.queryByText('Your plan is not saved yet')).not.toBeInTheDocument())
    expect(saveCurrentDesign).toHaveBeenCalledTimes(2)
    expect(useToastStore.getState().toast.message).toMatch(/^Saved to your account/)
  })

  it('also copes with a save that throws', async () => {
    saveCurrentDesign.mockRejectedValueOnce(new Error('network down'))
    render(<KeepPlanPrompt />)
    comeIn('ask')
    fireEvent.click(keepButton())
    expect(await screen.findByRole('alert')).toHaveTextContent('We couldn’t save it just now')
    expect(useHouseStore.getState().rooms).toBe(mine)
  })

  it('Not now closes it, saves nothing and leaves the plan; Escape does the same', () => {
    render(<KeepPlanPrompt />)
    comeIn('ask')
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }))
    expect(screen.queryByText('Your plan is still here')).not.toBeInTheDocument()
    comeIn('ask')
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByText('Your plan is still here')).not.toBeInTheDocument()
    expect(saveCurrentDesign).not.toHaveBeenCalled()
    expect(useHouseStore.getState().rooms).toBe(mine)
  })
})

describe('someone with saved designs', () => {
  beforeEach(() => useDesignsStore.setState({ designs: [SAVED, { ...SAVED, id: 'd2', name: 'Beach house' }] }))

  it('can open one of them instead, and is told the plan on screen would be replaced', () => {
    render(<KeepPlanPrompt />)
    comeIn('ask')
    expect(screen.getByRole('button', { name: 'Open a saved design instead' })).toBeInTheDocument()
    expect(screen.getByText(/You have 2 saved designs\. Opening one replaces the plan on your screen, which isn’t saved yet\. You will be asked again first\./)).toBeInTheDocument()
    expect(useHouseStore.getState().rooms).toBe(mine) // (offering is not replacing)
  })

  it('opens the list of designs to choose from, without replacing anything yet', () => {
    render(<KeepPlanPrompt />)
    comeIn('ask')
    fireEvent.click(screen.getByRole('button', { name: 'Open a saved design instead' }))
    expect(screen.getByText('My designs')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open Old flat' })).toBeInTheDocument()
    expect(useHouseStore.getState().rooms).toBe(mine)

    // ...and choosing one asks again, because the plan on screen is not saved
    fireEvent.click(screen.getByRole('button', { name: 'Open Old flat' }))
    expect(screen.getByRole('group', { name: 'Replace your plan with Old flat?' })).toBeInTheDocument()
    expect(useHouseStore.getState().rooms).toBe(mine)
  })

  it('says "1 saved design" for one', () => {
    useDesignsStore.setState({ designs: [SAVED] })
    render(<KeepPlanPrompt />)
    comeIn('ask')
    expect(screen.getByText(/You have 1 saved design\. /)).toBeInTheDocument()
  })
})

describe('someone who came in through Save or Share', () => {
  it('has the plan saved straight away, with a message and no question', async () => {
    render(<KeepPlanPrompt />)
    comeIn('save')
    await waitFor(() => expect(saveCurrentDesign).toHaveBeenCalledWith('user-1'))
    expect(useToastStore.getState().toast.message).toBe('Saved to your account as “Untitled design”. You can rename it in My designs.')
    expect(screen.queryByText('Your plan is still here')).not.toBeInTheDocument()
  })

  it('is told plainly, with a way to try again, when that save did not go through', async () => {
    saveCurrentDesign.mockResolvedValueOnce(false)
    render(<KeepPlanPrompt />)
    comeIn('save')
    expect(await screen.findByText('Your plan is not saved yet')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
    expect(useHouseStore.getState().rooms).toBe(mine)
  })

  it('saves only once, however many times the screen is drawn', async () => {
    const { rerender } = render(<KeepPlanPrompt />)
    comeIn('save')
    rerender(<KeepPlanPrompt />)
    rerender(<KeepPlanPrompt />)
    await waitFor(() => expect(saveCurrentDesign).toHaveBeenCalledTimes(1))
  })
})

describe('when there is nothing to ask about', () => {
  it.each([
    ['an empty plot', () => useHouseStore.setState({ rooms: [] })],
    ['the sample home nobody has changed', () => useHouseStore.setState({ rooms: INITIAL_ROOMS })],
    ['a plan that is already saved as it is', () => useDesignsStore.setState({ savedRooms: mine })],
    ['somebody else\'s shared design', () => useDesignsStore.setState({ sharedDesign: { id: 'x', name: 'Theirs' } })],
  ])('stays quiet for %s', (_, setUp) => {
    setUp()
    render(<KeepPlanPrompt />)
    comeIn('ask')
    expect(screen.queryByText('Your plan is still here')).not.toBeInTheDocument()
    expect(usePlanPromptStore.getState().intent).toBeNull() // (and does not come back later)
    expect(saveCurrentDesign).not.toHaveBeenCalled()
  })

  it('waits until someone is actually signed in', () => {
    useAuthStore.setState({ user: null })
    render(<KeepPlanPrompt />)
    comeIn('ask')
    expect(screen.queryByText('Your plan is still here')).not.toBeInTheDocument()
    act(() => useAuthStore.setState({ user: USER }))
    expect(screen.getByText('Your plan is still here')).toBeInTheDocument()
  })
})
