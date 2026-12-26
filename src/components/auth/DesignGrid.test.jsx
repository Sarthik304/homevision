// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import DesignsPanel from './DesignsPanel'
import useAuthStore from '../../store/useAuthStore'
import useDesignsStore from '../../store/useDesignsStore'
import useHouseStore from '../../store/useHouseStore'
import useToastStore from '../../store/useToastStore'
import { INITIAL_ROOMS } from '../../constants/initialLayout'
import { getColors } from '../../theme'

const USER = { id: 'user-1', email: 'a@b.com' }
const color = getColors(false)

// Christmas Day 2026, mid-afternoon, in the machine's own time zone
const NOW = new Date(2026, 11, 25, 15, 0, 0).getTime()
const ago = (ms) => new Date(NOW - ms).toISOString()
const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

const FIRST = { id: 'd1', name: 'First floor', updated_at: ago(3 * HOUR), is_public: false }
const BEACH = { id: 'd2', name: 'Beach house', updated_at: ago(2 * DAY), is_public: true, share_expires_at: null }
const ATTIC = { id: 'd3', name: 'Attic', updated_at: ago(30 * DAY), is_public: true, share_expires_at: ago(DAY) }
const DESIGNS = [FIRST, BEACH, ATTIC]

const summary = (fields = {}) => ({ roomCount: 3, floors: 1, carpet: 81.9, builtUp: 95, thumb: [{ id: 1, x: 0, y: 0, width: 4, height: 5, floorColor: '#aabbcc' }], ...fields })
const ready = (updatedAt, fields) => ({ updatedAt, status: 'ready', summary: summary(fields) })

let onClose
const actions = () => ({
  fetchDesigns: vi.fn(),
  loadPlans: vi.fn(),
  loadDesign: vi.fn().mockResolvedValue(true),
  copyDesign: vi.fn().mockResolvedValue('new-id'),
  deleteDesign: vi.fn().mockResolvedValue(true),
  renameDesign: vi.fn().mockResolvedValue({ ok: true }),
  saveDesign: vi.fn().mockResolvedValue(true),
  setDesignPublic: vi.fn(),
})

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] }) // (only the clock, so the screen can still wait for things)
  vi.setSystemTime(NOW)
  onClose = vi.fn()
  useAuthStore.setState({ user: USER, initializing: false })
  useHouseStore.setState({ unit: 'm' })
  useToastStore.setState({ toast: null })
  useDesignsStore.setState({
    designs: DESIGNS,
    plans: {},
    loadingDesigns: false,
    designsLoadFailed: false,
    savingDesign: false,
    deletingAllDesigns: false,
    designsError: null,
    activeDesignId: null,
    activeDesignName: null,
    sharedDesign: null,
    ...actions(),
  })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const renderPanel = () => render(<DesignsPanel onClose={onClose} color={color} />)
const cards = () => within(screen.getByRole('list', { name: 'Your saved designs' })).getAllByRole('listitem')
const names = () => cards().map((card) => card.getAttribute('aria-label'))
const card = (name) => cards().find((item) => item.getAttribute('aria-label') === name)

describe('the list while it loads, when it is empty, and when it fails', () => {
  it('says the designs are loading while there is nothing to show yet', () => {
    useDesignsStore.setState({ designs: [], loadingDesigns: true })
    renderPanel()
    expect(screen.getByRole('status')).toHaveTextContent('Loading your designs…')
    expect(screen.queryByText('You have no saved designs yet.')).not.toBeInTheDocument()
  })

  it('keeps showing the cards while the list is read again', () => {
    useDesignsStore.setState({ loadingDesigns: true })
    renderPanel()
    expect(names()).toHaveLength(3)
    expect(screen.queryByText('Loading your designs…')).not.toBeInTheDocument()
  })

  it('says there are no saved designs, and offers to save the plan on screen under the name typed above', () => {
    const saveDesign = vi.fn()
    useDesignsStore.setState({ designs: [], saveDesign })
    renderPanel()
    expect(screen.getByText('You have no saved designs yet.')).toBeInTheDocument()
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()

    fireEvent.change(screen.getByPlaceholderText('Design name'), { target: { value: '  My flat ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save the plan on screen' }))
    expect(saveDesign).toHaveBeenCalledWith(USER.id, 'My flat')
  })

  it('saves under "Untitled design" when the name is blank', () => {
    const saveDesign = vi.fn()
    useDesignsStore.setState({ designs: [], saveDesign })
    renderPanel()
    fireEvent.change(screen.getByPlaceholderText('Design name'), { target: { value: '   ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save the plan on screen' }))
    expect(saveDesign).toHaveBeenCalledWith(USER.id, 'Untitled design')
  })

  it('greys the save button out while a save is going on', () => {
    useDesignsStore.setState({ designs: [], savingDesign: true })
    renderPanel()
    const buttons = screen.getAllByRole('button', { name: 'Saving…' })
    expect(buttons.length).toBeGreaterThan(0)
    buttons.forEach((button) => expect(button).toBeDisabled())
  })

  it('says the designs could not be loaded, with the reason once, and tries again when asked', () => {
    const fetchDesigns = vi.fn()
    useDesignsStore.setState({ designs: [], designsLoadFailed: true, designsError: 'offline', fetchDesigns })
    renderPanel()
    expect(screen.getByRole('alert')).toHaveTextContent('We couldn’t load your designs. offline')
    expect(screen.getAllByText(/offline/)).toHaveLength(1)
    expect(screen.queryByText('You have no saved designs yet.')).not.toBeInTheDocument()

    expect(fetchDesigns).toHaveBeenCalledTimes(1) // (when the panel opened)
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(fetchDesigns).toHaveBeenCalledTimes(2)
    expect(fetchDesigns).toHaveBeenLastCalledWith(USER.id)
  })

  it('shows a failed save above the list as before, even when no design is saved yet', () => {
    useDesignsStore.setState({ designs: [], designsLoadFailed: false, designsError: 'storage is full' })
    renderPanel()
    expect(screen.getByText('storage is full')).toBeInTheDocument()
    expect(screen.getByText('You have no saved designs yet.')).toBeInTheDocument()
  })

  it('shows an error from another action above the cards', () => {
    useDesignsStore.setState({ designsError: 'storage is full' })
    renderPanel()
    expect(screen.getByText('storage is full')).toBeInTheDocument()
    expect(names()).toHaveLength(3)
  })
})

describe('what a card says', () => {
  it('has the name, a picture of the plan, the carpet and built-up area in metres, and the rooms', () => {
    useDesignsStore.setState({ plans: { d1: ready(FIRST.updated_at) } })
    renderPanel()
    const first = card('First floor')
    expect(within(first).getByText('First floor')).toBeInTheDocument()
    expect(within(first).getByRole('img', { name: 'Plan of First floor' })).toBeInTheDocument()
    expect(within(first).getByText('Carpet 81.9 m²')).toBeInTheDocument()
    expect(within(first).getByText('Built-up 95.0 m²')).toBeInTheDocument()
    expect(within(first).getByText('3 rooms')).toBeInTheDocument()
  })

  it('gives the area in the unit the plan is shown in', () => {
    useHouseStore.setState({ unit: 'ft' })
    useDesignsStore.setState({ plans: { d1: ready(FIRST.updated_at) } })
    renderPanel()
    expect(within(card('First floor')).getByText('Carpet 882 sq ft')).toBeInTheDocument()
    expect(within(card('First floor')).getByText('Built-up 1,023 sq ft')).toBeInTheDocument()
  })

  it('counts floors when there are several', () => {
    useDesignsStore.setState({ plans: { d1: ready(FIRST.updated_at, { roomCount: 8, floors: 2 }) } })
    renderPanel()
    expect(within(card('First floor')).getByText('8 rooms · 2 floors')).toBeInTheDocument()
  })

  it('says it is still working out the area, and drawing, until the plan is read', () => {
    renderPanel()
    const first = card('First floor')
    expect(within(first).getByText('Area: working it out…')).toBeInTheDocument()
    expect(within(first).getByText('Drawing…')).toBeInTheDocument()
    expect(within(first).queryByRole('img')).not.toBeInTheDocument()
  })

  it('says so for a design that was saved with no rooms', () => {
    useDesignsStore.setState({ plans: { d1: ready(FIRST.updated_at, { roomCount: 0, carpet: 0, builtUp: 0, thumb: [] }) } })
    renderPanel()
    const first = card('First floor')
    expect(within(first).getByText('No rooms yet')).toBeInTheDocument()
    expect(within(first).getByText('Empty plot')).toBeInTheDocument()
  })

  it('says so for a design whose data cannot be read', () => {
    useDesignsStore.setState({ plans: { d1: { updatedAt: FIRST.updated_at, status: 'damaged' } } })
    renderPanel()
    const first = card('First floor')
    expect(within(first).getByText('Its data couldn’t be read')).toBeInTheDocument()
    expect(within(first).getByText('This design’s picture can’t be drawn')).toBeInTheDocument()
  })

  it('says when each was last edited, in plain words', () => {
    renderPanel()
    expect(within(card('First floor')).getByText('Edited 3 hours ago')).toBeInTheDocument()
    expect(within(card('Beach house')).getByText('Edited 2 days ago')).toBeInTheDocument()
    expect(within(card('Attic')).getByText(/^Edited .*2026$/)).toBeInTheDocument()
  })

  it('says whether the link is off, on, or has run out', () => {
    renderPanel()
    expect(within(card('First floor')).getByText('Not shared')).toBeInTheDocument()
    expect(within(card('Beach house')).getByText('Shared by link')).toBeInTheDocument()
    expect(within(card('Attic')).getByText('Link expired')).toBeInTheDocument()
  })

  it('marks the design that is open, and only that one', () => {
    useDesignsStore.setState({ activeDesignId: 'd2', activeDesignName: 'Beach house' })
    renderPanel()
    expect(within(card('Beach house')).getByText('Open now')).toBeInTheDocument()
    expect(screen.getAllByText('Open now')).toHaveLength(1)
  })

  it('puts a long name on one line with its whole name to hover over, and in its labels', () => {
    const long = 'A very long name for a design '.repeat(5).trim()
    useDesignsStore.setState({ designs: [{ ...FIRST, name: long }] })
    renderPanel()
    expect(screen.getByText(long)).toHaveAttribute('title', long)
    expect(screen.getByRole('button', { name: `Open ${long}` })).toBeInTheDocument()
  })
})

describe('reading the pictures', () => {
  it('asks for the pictures of every card when the browser cannot tell what is on screen', () => {
    const loadPlans = vi.fn()
    useDesignsStore.setState({ loadPlans })
    renderPanel()
    const asked = new Set(loadPlans.mock.calls.flatMap(([ids]) => ids))
    expect(asked).toEqual(new Set(['d1', 'd2', 'd3']))
  })

  it('asks only for the cards that have come into view', () => {
    const watchers = []
    class FakeObserver {
      constructor(callback) {
        this.callback = callback
        watchers.push(this)
      }
      observe(element) {
        this.element = element
      }
      unobserve() {}
      disconnect() {}
    }
    vi.stubGlobal('IntersectionObserver', FakeObserver)
    const loadPlans = vi.fn()
    useDesignsStore.setState({ loadPlans })
    renderPanel()
    expect(loadPlans).not.toHaveBeenCalled()

    const beach = card('Beach house')
    const watcher = watchers.find((w) => w.element === beach)
    act(() => watcher.callback([{ isIntersecting: false, target: beach }]))
    expect(loadPlans).not.toHaveBeenCalled()
    act(() => watcher.callback([{ isIntersecting: true, target: beach }]))
    expect(loadPlans).toHaveBeenLastCalledWith(['d2'])

    const attic = card('Attic')
    act(() => watchers.find((w) => w.element === attic).callback([{ isIntersecting: true, target: attic }]))
    expect(loadPlans).toHaveBeenLastCalledWith(['d2', 'd3'])
  })

  it('offers to try a picture again when it did not load', () => {
    const loadPlans = vi.fn()
    useDesignsStore.setState({ loadPlans, plans: { d1: { updatedAt: FIRST.updated_at, status: 'failed', error: 'offline' } } })
    renderPanel()
    expect(within(card('First floor')).getByText('Picture not loaded')).toBeInTheDocument()
    loadPlans.mockClear()
    fireEvent.click(screen.getByRole('button', { name: 'Try loading the picture of First floor again' }))
    expect(loadPlans).toHaveBeenCalledWith(['d1'], { retry: true })
  })
})

describe('searching and sorting', () => {
  it('shows how many designs there are, beside the heading (and the status line stays empty until a search narrows the list)', () => {
    renderPanel()
    expect(screen.getByText('Saved designs').parentElement).toHaveTextContent('Saved designs · 3')
    expect(screen.getAllByRole('status').map((el) => el.textContent)).toEqual([''])
  })

  it('shows only the designs with the words typed in their name, and says how many', () => {
    renderPanel()
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search your designs by name' }), { target: { value: 'HOUSE' } })
    expect(names()).toEqual(['Beach house'])
    expect(screen.getAllByRole('status').map((el) => el.textContent)).toContain('1 of 3 designs')
  })

  it('says nothing matches, and the search can be cleared', () => {
    renderPanel()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: ' xyz ' } })
    expect(screen.getByText('No designs match “xyz”.')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Your saved designs' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Clear the search' }))
    expect(screen.getByRole('searchbox')).toHaveValue('')
    expect(names()).toHaveLength(3)
  })

  it('lists the most recently edited first, and sorts as asked', () => {
    renderPanel()
    expect(names()).toEqual(['First floor', 'Beach house', 'Attic'])
    const sort = screen.getByRole('combobox', { name: 'Sort designs' })
    expect(sort).toHaveValue('newest')

    fireEvent.change(sort, { target: { value: 'oldest' } })
    expect(names()).toEqual(['Attic', 'Beach house', 'First floor'])
    fireEvent.change(sort, { target: { value: 'name' } })
    expect(names()).toEqual(['Attic', 'Beach house', 'First floor'])
    fireEvent.change(sort, { target: { value: 'name-desc' } })
    expect(names()).toEqual(['First floor', 'Beach house', 'Attic'])
    fireEvent.change(sort, { target: { value: 'shared' } })
    expect(names()).toEqual(['Beach house', 'Attic', 'First floor'])
  })

  it('offers the choices in plain words', () => {
    renderPanel()
    const options = within(screen.getByRole('combobox', { name: 'Sort designs' })).getAllByRole('option')
    expect(options.map((o) => o.textContent)).toEqual(['Last edited', 'Oldest edited', 'Name A–Z', 'Name Z–A', 'Shared first'])
  })

  it('sorts the list on screen without changing the one in the store', () => {
    renderPanel()
    fireEvent.change(screen.getByRole('combobox', { name: 'Sort designs' }), { target: { value: 'name' } })
    expect(useDesignsStore.getState().designs.map((d) => d.id)).toEqual(['d1', 'd2', 'd3'])
  })

  it('Escape in the search box closes the panel, like anywhere else in it', () => {
    renderPanel()
    fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})

describe('opening a design', () => {
  it('opens it and closes the panel', async () => {
    const loadDesign = vi.fn().mockResolvedValue(true)
    useDesignsStore.setState({ loadDesign })
    renderPanel()
    fireEvent.click(screen.getByRole('button', { name: 'Open Beach house' }))
    expect(loadDesign).toHaveBeenCalledWith('d2')
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
  })

  it('says why, on the card, and stays open when it cannot be opened', async () => {
    const loadDesign = vi.fn().mockImplementation(async () => {
      useDesignsStore.setState({ designsError: 'It broke' })
      return false
    })
    useDesignsStore.setState({ loadDesign })
    renderPanel()
    fireEvent.click(screen.getByRole('button', { name: 'Open First floor' }))

    expect(await within(card('First floor')).findByRole('alert')).toHaveTextContent('Couldn’t open it. It broke')
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Open First floor' })).not.toBeDisabled()
  })

  it('says "Opening…" while it opens', async () => {
    let finish
    useDesignsStore.setState({ loadDesign: vi.fn(() => new Promise((resolve) => (finish = resolve))) })
    renderPanel()
    fireEvent.click(screen.getByRole('button', { name: 'Open First floor' }))
    expect(await screen.findByRole('button', { name: 'Open First floor' })).toHaveTextContent('Opening…')
    expect(screen.getByRole('button', { name: 'Open First floor' })).toBeDisabled()
    await act(async () => finish(true))
  })
})

describe('opening a design while the plan on screen is only in this browser', () => {
  const mine = [{ id: 'm1', name: 'My study', x: 0, y: 0, width: 4, height: 3 }]
  const atRisk = (fields = {}) => {
    useHouseStore.setState({ rooms: mine })
    useDesignsStore.setState({ savedRooms: null, savedNorth: null, savedCutHeight: null, ...fields })
  }
  afterEach(() => useHouseStore.setState({ rooms: INITIAL_ROOMS }))

  it('asks first, on the card, and opens nothing until the answer', () => {
    atRisk()
    const loadDesign = vi.fn().mockResolvedValue(true)
    useDesignsStore.setState({ loadDesign })
    renderPanel()
    fireEvent.click(screen.getByRole('button', { name: 'Open Beach house' }))

    const question = within(card('Beach house')).getByRole('group', { name: 'Replace your plan with Beach house?' })
    expect(question).toHaveTextContent('has changes that are not saved to your account')
    expect(question).toHaveTextContent('Opening “Beach house” replaces it')
    expect(loadDesign).not.toHaveBeenCalled()
    expect(useHouseStore.getState().rooms).toBe(mine)
    expect(within(question).getByRole('button', { name: 'Save it first, then open' })).toHaveFocus()
  })

  it('Cancel (and Escape) leave the plan and the panel alone', () => {
    atRisk()
    const loadDesign = vi.fn()
    useDesignsStore.setState({ loadDesign })
    renderPanel()
    fireEvent.click(screen.getByRole('button', { name: 'Open Beach house' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('group', { name: /Replace your plan/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Open Beach house' }))
    fireEvent.keyDown(screen.getByRole('button', { name: 'Save it first, then open' }), { key: 'Escape' })
    expect(screen.queryByRole('group', { name: /Replace your plan/ })).not.toBeInTheDocument()
    expect(loadDesign).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
    expect(useHouseStore.getState().rooms).toBe(mine)
  })

  it('"Save it first, then open" saves the plan, and only then opens the design', async () => {
    atRisk()
    const order = []
    const saveCurrentDesign = vi.fn(async () => (order.push('saved'), true))
    const loadDesign = vi.fn(async () => (order.push('opened'), true))
    useDesignsStore.setState({ saveCurrentDesign, loadDesign })
    renderPanel()
    fireEvent.click(screen.getByRole('button', { name: 'Open Beach house' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save it first, then open' }))
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
    expect(saveCurrentDesign).toHaveBeenCalledWith(USER.id)
    expect(loadDesign).toHaveBeenCalledWith('d2')
    expect(order).toEqual(['saved', 'opened'])
  })

  it('opens nothing, and says why, when the plan could not be saved first', async () => {
    atRisk()
    const loadDesign = vi.fn()
    useDesignsStore.setState({ saveCurrentDesign: vi.fn(async () => (useDesignsStore.setState({ saveError: 'offline' }), false)), loadDesign })
    renderPanel()
    fireEvent.click(screen.getByRole('button', { name: 'Open Beach house' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save it first, then open' }))
    expect(await within(card('Beach house')).findByRole('alert')).toHaveTextContent('Couldn’t save your plan, so nothing was opened and your plan is still on screen. offline')
    expect(loadDesign).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
    expect(useHouseStore.getState().rooms).toBe(mine)
  })

  it('"Open without saving" replaces the plan, because that is what was asked for', async () => {
    atRisk()
    const loadDesign = vi.fn().mockResolvedValue(true)
    useDesignsStore.setState({ loadDesign })
    renderPanel()
    fireEvent.click(screen.getByRole('button', { name: 'Open Beach house' }))
    fireEvent.click(screen.getByRole('button', { name: 'Open without saving' }))
    expect(loadDesign).toHaveBeenCalledWith('d2')
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
  })

  it('does not ask when the plan on screen is exactly what is saved', () => {
    atRisk({ savedRooms: mine })
    const loadDesign = vi.fn().mockResolvedValue(true)
    useDesignsStore.setState({ loadDesign })
    renderPanel()
    fireEvent.click(screen.getByRole('button', { name: 'Open Beach house' }))
    expect(screen.queryByRole('group', { name: /Replace your plan/ })).not.toBeInTheDocument()
    expect(loadDesign).toHaveBeenCalledWith('d2')
  })
})

describe('renaming a design', () => {
  const start = (name = 'First floor') => {
    fireEvent.click(screen.getByRole('button', { name: `Rename ${name}` }))
    return screen.getByRole('textbox', { name: `New name for ${name}` })
  }

  it('opens a field on the card with the name in it, which can be at most 80 characters', () => {
    renderPanel()
    const field = start()
    expect(field).toHaveValue('First floor')
    expect(field).toHaveAttribute('maxlength', '80')
    expect(within(card('First floor')).getByRole('button', { name: 'Save name' })).toBeInTheDocument()
  })

  it('saves the new name when the form is sent (Enter in the field does that), and says so', async () => {
    const renameDesign = vi.fn().mockResolvedValue({ ok: true })
    useDesignsStore.setState({ renameDesign })
    renderPanel()
    const field = start()
    expect(field.form.querySelector('button[type="submit"]')).toHaveTextContent('Save name') // (so Enter sends it)
    fireEvent.change(field, { target: { value: '  Ground floor ' } })
    fireEvent.submit(field.form)

    expect(renameDesign).toHaveBeenCalledWith(USER.id, 'd1', 'Ground floor')
    await waitFor(() => expect(screen.queryByRole('textbox', { name: /New name for/ })).not.toBeInTheDocument())
    expect(useToastStore.getState().toast?.message).toBe('Renamed to “Ground floor”.')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Rename First floor' })).toHaveFocus())
  })

  it('the Save name button does the same', async () => {
    const renameDesign = vi.fn().mockResolvedValue({ ok: true })
    useDesignsStore.setState({ renameDesign })
    renderPanel()
    fireEvent.change(start(), { target: { value: 'Ground floor' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save name' }))
    expect(renameDesign).toHaveBeenCalledWith(USER.id, 'd1', 'Ground floor')
  })

  it('Escape puts the field away without saving, without closing the panel, and gives the focus back', () => {
    const renameDesign = vi.fn()
    useDesignsStore.setState({ renameDesign })
    renderPanel()
    const field = start()
    fireEvent.change(field, { target: { value: 'Something else' } })
    fireEvent.keyDown(field, { key: 'Escape' })

    expect(screen.queryByRole('textbox', { name: /New name for/ })).not.toBeInTheDocument()
    expect(renameDesign).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByText('My designs')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Rename First floor' })).toHaveFocus()
    expect(within(card('First floor')).getByText('First floor')).toBeInTheDocument() // (the name is as it was)
  })

  it('Cancel does the same as Escape', () => {
    renderPanel()
    start()
    fireEvent.click(within(card('First floor')).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('textbox', { name: /New name for/ })).not.toBeInTheDocument()
  })

  it('asks for a name when it is empty, and asks the store for nothing', () => {
    const renameDesign = vi.fn()
    useDesignsStore.setState({ renameDesign })
    renderPanel()
    const field = start()
    fireEvent.change(field, { target: { value: '   ' } })
    fireEvent.submit(field.form)

    expect(within(card('First floor')).getByRole('alert')).toHaveTextContent('Give the design a name.')
    expect(renameDesign).not.toHaveBeenCalled()
    expect(screen.getByRole('textbox', { name: 'New name for First floor' })).toBeInTheDocument()
  })

  it('says why, and keeps the field with what was typed, when the rename fails', async () => {
    const renameDesign = vi.fn().mockResolvedValue({ ok: false, error: 'row-level security' })
    useDesignsStore.setState({ renameDesign })
    renderPanel()
    const field = start()
    fireEvent.change(field, { target: { value: 'Ground floor' } })
    fireEvent.submit(field.form)

    expect(await within(card('First floor')).findByRole('alert')).toHaveTextContent('Couldn’t rename it. row-level security')
    expect(screen.getByRole('textbox', { name: 'New name for First floor' })).toHaveValue('Ground floor')
    expect(screen.getByRole('textbox', { name: 'New name for First floor' })).not.toBeDisabled()
    expect(useToastStore.getState().toast).toBeNull()
  })

  it('greys the field out while the name is being saved', async () => {
    let finish
    useDesignsStore.setState({ renameDesign: vi.fn(() => new Promise((resolve) => (finish = resolve))) })
    renderPanel()
    const field = start()
    fireEvent.submit(field.form)
    await waitFor(() => expect(screen.getByRole('textbox', { name: /New name for/ })).toBeDisabled())
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled()
    await act(async () => finish({ ok: true }))
  })

  it('shows the new name on the card (the store changes the list)', async () => {
    const renameDesign = vi.fn(async (userId, id, name) => {
      useDesignsStore.setState({ designs: DESIGNS.map((d) => (d.id === id ? { ...d, name } : d)) })
      return { ok: true }
    })
    useDesignsStore.setState({ renameDesign })
    renderPanel()
    const field = start()
    fireEvent.change(field, { target: { value: 'Ground floor' } })
    fireEvent.submit(field.form)
    await waitFor(() => expect(names()).toContain('Ground floor'))
    expect(names()).not.toContain('First floor')
  })
})

describe('deleting a design', () => {
  const start = (name = 'First floor') => fireEvent.click(screen.getByRole('button', { name: `Delete ${name}` }))

  it('asks first, on the card, naming the design, with the safe answer in focus', () => {
    const deleteDesign = vi.fn()
    const confirm = vi.spyOn(window, 'confirm')
    useDesignsStore.setState({ deleteDesign })
    renderPanel()
    start()

    const ask = within(card('First floor')).getByRole('group', { name: 'Delete First floor?' })
    expect(ask).toHaveTextContent('Delete “First floor”? This can’t be undone.')
    expect(within(ask).getByRole('button', { name: 'Keep it' })).toHaveFocus()
    expect(deleteDesign).not.toHaveBeenCalled()
    expect(confirm).not.toHaveBeenCalled() // (no browser pop-up)
    confirm.mockRestore()
  })

  it('"Keep it" puts the question away and deletes nothing', () => {
    const deleteDesign = vi.fn()
    useDesignsStore.setState({ deleteDesign })
    renderPanel()
    start()
    fireEvent.click(screen.getByRole('button', { name: 'Keep it' }))
    expect(screen.queryByRole('group', { name: /Delete First floor/ })).not.toBeInTheDocument()
    expect(deleteDesign).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Delete First floor' })).toHaveFocus()
  })

  it('Escape does the same as "Keep it", without closing the panel', () => {
    const deleteDesign = vi.fn()
    useDesignsStore.setState({ deleteDesign })
    renderPanel()
    start()
    fireEvent.keyDown(screen.getByRole('button', { name: 'Keep it' }), { key: 'Escape' })
    expect(screen.queryByRole('group', { name: /Delete First floor/ })).not.toBeInTheDocument()
    expect(deleteDesign).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('"Delete it" deletes that design for this person and says so', async () => {
    const deleteDesign = vi.fn().mockResolvedValue(true)
    useDesignsStore.setState({ deleteDesign })
    renderPanel()
    start('Beach house')
    fireEvent.click(screen.getByRole('button', { name: 'Delete it' }))

    expect(deleteDesign).toHaveBeenCalledWith(USER.id, 'd2')
    await waitFor(() => expect(useToastStore.getState().toast?.message).toBe('Deleted “Beach house”.'))
  })

  it('takes the card away when the store has deleted the design', async () => {
    const deleteDesign = vi.fn(async (userId, id) => {
      useDesignsStore.setState({ designs: DESIGNS.filter((d) => d.id !== id) })
      return true
    })
    useDesignsStore.setState({ deleteDesign })
    renderPanel()
    start()
    fireEvent.click(screen.getByRole('button', { name: 'Delete it' }))
    await waitFor(() => expect(names()).toEqual(['Beach house', 'Attic']))
  })

  it('says why, and leaves the question open, when it could not be deleted', async () => {
    const deleteDesign = vi.fn().mockImplementation(async () => {
      useDesignsStore.setState({ designsError: 'offline' })
      return false
    })
    useDesignsStore.setState({ deleteDesign })
    renderPanel()
    start()
    fireEvent.click(screen.getByRole('button', { name: 'Delete it' }))

    expect(await within(card('First floor')).findByRole('alert')).toHaveTextContent('Couldn’t delete it. offline')
    expect(screen.getByRole('button', { name: 'Delete it' })).not.toBeDisabled()
    expect(useToastStore.getState().toast).toBeNull()
    expect(names()).toHaveLength(3)
  })

  it('says "Deleting…" while it is deleted', async () => {
    let finish
    useDesignsStore.setState({ deleteDesign: vi.fn(() => new Promise((resolve) => (finish = resolve))) })
    renderPanel()
    start()
    fireEvent.click(screen.getByRole('button', { name: 'Delete it' }))
    expect(await screen.findByRole('button', { name: 'Deleting…' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Keep it' })).toBeDisabled()
    await act(async () => finish(false))
  })

  it('warns that the plan on screen stays but is no longer saved, when it is the design that is open', () => {
    useDesignsStore.setState({ activeDesignId: 'd1', activeDesignName: 'First floor' })
    renderPanel()
    start()
    expect(screen.getByRole('group', { name: 'Delete First floor?' })).toHaveTextContent('It is the plan you have open: it stays on the screen')
  })

  it('does not warn about that for a design that is not open', () => {
    useDesignsStore.setState({ activeDesignId: 'd2', activeDesignName: 'Beach house' })
    renderPanel()
    start()
    expect(screen.getByRole('group', { name: 'Delete First floor?' })).not.toHaveTextContent('plan you have open')
  })

  it('still has "Delete all", which asks in the browser as it always did', () => {
    const deleteAllDesigns = vi.fn()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    useDesignsStore.setState({ deleteAllDesigns })
    renderPanel()
    fireEvent.click(screen.getByText('Delete all'))
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('3'))
    expect(deleteAllDesigns).toHaveBeenCalledWith(USER.id)
    confirm.mockRestore()
  })
})

describe('copying a design from its card', () => {
  it('asks for a name, filled in, and makes the copy of that design', async () => {
    const copyDesign = vi.fn().mockResolvedValue('new-id')
    useDesignsStore.setState({ copyDesign })
    renderPanel()
    fireEvent.click(screen.getByRole('button', { name: 'Copy Beach house' }))
    const field = screen.getByRole('textbox', { name: 'Name for the copy of Beach house' })
    expect(field).toHaveValue('Beach house copy')
    fireEvent.change(field, { target: { value: 'Option B' } })
    fireEvent.click(screen.getByRole('button', { name: 'Make copy' }))

    expect(copyDesign).toHaveBeenCalledWith(USER.id, 'd2', 'Option B')
    await waitFor(() => expect(useToastStore.getState().toast?.message).toMatch(/Made “Option B”/))
    expect(screen.queryByRole('textbox', { name: /Name for the copy/ })).not.toBeInTheDocument()
  })

  it('says why, on the card, and keeps the form when the copy could not be made', async () => {
    const copyDesign = vi.fn().mockImplementation(async () => {
      useDesignsStore.setState({ designsError: 'storage is full' })
      return null
    })
    useDesignsStore.setState({ copyDesign })
    renderPanel()
    fireEvent.click(screen.getByRole('button', { name: 'Copy Beach house' }))
    fireEvent.click(screen.getByRole('button', { name: 'Make copy' }))

    expect(await within(card('Beach house')).findByRole('alert')).toHaveTextContent('Couldn’t make the copy. storage is full')
    expect(screen.getByRole('textbox', { name: /Name for the copy of Beach house/ })).toBeInTheDocument()
  })

  it('Escape puts the form away without closing the panel', () => {
    renderPanel()
    fireEvent.click(screen.getByRole('button', { name: 'Copy Beach house' }))
    fireEvent.keyDown(screen.getByRole('textbox', { name: /Name for the copy/ }), { key: 'Escape' })
    expect(screen.queryByRole('textbox', { name: /Name for the copy/ })).not.toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })
})

describe('sharing a design from its card', () => {
  it('opens the share sheet for that design', () => {
    renderPanel()
    fireEvent.click(screen.getByRole('button', { name: 'Share Beach house' }))
    expect(screen.getByText('Share “Beach house”')).toBeInTheDocument()
  })
})

describe('one thing open at a time', () => {
  it('opening rename on a card puts away what another card had open', () => {
    renderPanel()
    fireEvent.click(screen.getByRole('button', { name: 'Rename First floor' }))
    expect(screen.getByRole('textbox', { name: 'New name for First floor' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Delete Beach house' }))
    expect(screen.queryByRole('textbox', { name: /New name for/ })).not.toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Delete Beach house?' })).toBeInTheDocument()
    // (and the first card has its buttons back)
    expect(within(card('First floor')).getByRole('button', { name: 'Rename First floor' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Copy First floor' }))
    expect(screen.queryByRole('group', { name: /Delete Beach house/ })).not.toBeInTheDocument()
    expect(screen.getAllByRole('textbox', { name: /Name for the copy/ })).toHaveLength(1)
  })
})
