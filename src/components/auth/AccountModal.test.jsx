// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

// Supabase is a mock: no account is made and nothing is read from or written to a real database.
const mockAuth = { updateUser: vi.fn(), signOut: vi.fn() }
const mockRpc = vi.fn()
vi.mock('../../lib/supabaseClient', () => ({ supabase: { auth: mockAuth, rpc: (...args) => mockRpc(...args) } }))

const { default: AccountModal } = await import('./AccountModal')
const { default: useAuthStore } = await import('../../store/useAuthStore')
const { default: useDesignsStore } = await import('../../store/useDesignsStore')
const { default: useHouseStore } = await import('../../store/useHouseStore')
const { getColors } = await import('../../theme')
const { INITIAL_ROOMS } = await import('../../constants/initialLayout')

const USER = { id: 'user-1', email: 'me@example.com' }
const color = getColors(false)
const design = (id, name) => ({ id, name, rooms: INITIAL_ROOMS, updated_at: '2026-12-01T09:30:00Z' })

let readAllDesigns
let saved // what the browser was handed: { name, text }

beforeEach(() => {
  vi.clearAllMocks()
  saved = null
  URL.createObjectURL = vi.fn((blob) => ({ blob }))
  URL.revokeObjectURL = vi.fn()
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
    saved = { name: this.download, blob: this.href }
  })
  readAllDesigns = vi.fn()
  useAuthStore.setState({ user: USER, initializing: false, authLoading: false, authError: null, recovery: null })
  useHouseStore.setState({ unit: 'ft' })
  useDesignsStore.setState({
    designs: [{ id: 'd1', name: 'One' }, { id: 'd2', name: 'Two' }],
    loadingDesigns: false,
    designsLoadFailed: false,
    fetchDesigns: vi.fn(),
    readAllDesigns,
  })
})

afterEach(() => vi.restoreAllMocks())

describe('Account', () => {
  it('shows who is signed in', () => {
    render(<AccountModal onClose={() => {}} color={color} />)
    expect(screen.getByText('Account')).toBeInTheDocument()
    expect(screen.getByText('me@example.com')).toBeInTheDocument()
  })

  it('brings the list of designs up to date when it opens', () => {
    const fetchDesigns = vi.fn()
    useDesignsStore.setState({ fetchDesigns })
    render(<AccountModal onClose={() => {}} color={color} />)
    expect(fetchDesigns).toHaveBeenCalledWith('user-1')
  })

  it('keeps deleting the account here, with its confirmation word: nothing happens until it is typed', async () => {
    mockRpc.mockResolvedValue({ error: null })
    mockAuth.signOut.mockResolvedValue({ error: null })
    const onClose = vi.fn()
    render(<AccountModal onClose={onClose} color={color} />)

    fireEvent.click(screen.getByText('Delete my account'))
    expect(screen.getByText(/permanently deletes your account and all 2 saved designs/)).toBeInTheDocument()
    expect(screen.getByText('Permanently delete account')).toBeDisabled()
    expect(mockRpc).not.toHaveBeenCalled()

    fireEvent.change(screen.getByPlaceholderText('DELETE'), { target: { value: 'DELETE' } })
    fireEvent.click(screen.getByText('Permanently delete account'))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(mockRpc).toHaveBeenCalledWith('delete_own_account')
  })

  it('does not say how many designs will go when it does not know', () => {
    useDesignsStore.setState({ designs: [], designsLoadFailed: true })
    render(<AccountModal onClose={() => {}} color={color} />)
    fireEvent.click(screen.getByText('Delete my account'))
    expect(screen.getByText(/and all your saved designs/)).toBeInTheDocument()
    expect(screen.queryByText(/all 0 saved/)).not.toBeInTheDocument()
  })

  it('suggests downloading before deleting', () => {
    render(<AccountModal onClose={() => {}} color={color} />)
    expect(screen.getByText(/Download them first/)).toBeInTheDocument()
  })
})

describe('Download all my designs', () => {
  it('says what is in the file before anything is downloaded', () => {
    render(<AccountModal onClose={() => {}} color={color} />)
    expect(screen.getByText(/You have 2 saved designs/)).toBeInTheDocument()
    expect(screen.getByText(/name, rooms, doors, windows, furniture/)).toBeInTheDocument()
    expect(screen.getByText(/which way north points, how high the walls are cut in 3D, and when you last edited it/)).toBeInTheDocument()
    expect(screen.getByText(/A plan you have open but have not saved is not in it/)).toBeInTheDocument()
  })

  it('reads the designs with progress, then hands the browser one file, and says what it holds', async () => {
    let finish
    readAllDesigns.mockImplementation((userId, { onProgress }) => {
      onProgress(0, 2)
      return new Promise((resolve) => {
        finish = () => {
          onProgress(2, 2)
          resolve({ ok: true, designs: [design('d1', 'One'), design('d2', 'Two')] })
        }
      })
    })
    render(<AccountModal onClose={() => {}} color={color} />)
    fireEvent.click(screen.getByRole('button', { name: 'Download all my designs' }))

    expect(await screen.findByText('Reading your designs: 0 of 2')).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0')
    expect(screen.getByRole('button', { name: 'Getting your designs…' })).toBeDisabled()
    expect(readAllDesigns).toHaveBeenCalledWith('user-1', expect.any(Object))

    finish()
    expect(await screen.findByText(/2 designs are in homevision-designs-/)).toBeInTheDocument()
    expect(saved.name).toMatch(/^homevision-designs-\d{4}-\d{2}-\d{2}\.json$/)
    const { blob } = URL.createObjectURL.mock.results[0].value
    const file = JSON.parse(await blob.text())
    expect(file).toMatchObject({ format: 'homevision-designs', count: 2, account: { email: 'me@example.com' } })
    expect(file.designs.map((d) => d.name)).toEqual(['One', 'Two'])
    expect(file.designs[0]).toMatchObject({ units: { shownIn: 'ft' }, lastEdited: '2026-12-01T09:30:00Z' }) // (the unit being viewed in)
  })

  it('downloads nothing, and says plainly why, when the designs cannot be read; Try again works', async () => {
    readAllDesigns.mockResolvedValueOnce({ ok: false, error: 'offline' })
    render(<AccountModal onClose={() => {}} color={color} />)
    fireEvent.click(screen.getByRole('button', { name: 'Download all my designs' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/nothing was downloaded/)
    expect(saved).toBeNull()
    expect(screen.queryByText(/offline/)).not.toBeInTheDocument() // (the server's own words are not shown)

    readAllDesigns.mockResolvedValueOnce({ ok: true, designs: [design('d1', 'One')] })
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText(/1 design is in homevision-designs-/)).toBeInTheDocument()
    expect(saved).not.toBeNull()
  })

  it('says so, and offers nothing to download, when nothing is saved', () => {
    useDesignsStore.setState({ designs: [] })
    render(<AccountModal onClose={() => {}} color={color} />)
    expect(screen.getByText(/not saved any designs yet, so there is nothing to download/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Download all my designs' })).toBeDisabled()
  })

  it('says when a design had to go in as it is stored', async () => {
    readAllDesigns.mockResolvedValue({ ok: true, designs: [design('d1', 'One'), { id: 'd2', name: 'Broken', rooms: 'junk', updated_at: '2026-12-02T00:00:00Z' }] })
    render(<AccountModal onClose={() => {}} color={color} />)
    fireEvent.click(screen.getByRole('button', { name: 'Download all my designs' }))
    expect(await screen.findByText(/One design could not be read as a plan, so it is in the file exactly as saved/)).toBeInTheDocument()
  })
})

describe('Change my password', () => {
  it('opens the form with Show buttons, checks the two boxes, saves, and leaves the person signed in', async () => {
    mockAuth.updateUser.mockResolvedValue({ data: { user: USER }, error: null })
    render(<AccountModal onClose={() => {}} color={color} />)
    fireEvent.click(screen.getByRole('button', { name: 'Change my password' }))

    expect(screen.getAllByRole('button', { name: 'Show password' })).toHaveLength(2)
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'brand-new-1' } })
    fireEvent.change(screen.getByLabelText('Type it again'), { target: { value: 'brand-new-2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save new password' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/don't match/)
    expect(mockAuth.updateUser).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('Type it again'), { target: { value: 'brand-new-1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save new password' }))

    expect(await screen.findByText('Your password is changed. You are still signed in.')).toBeInTheDocument()
    expect(mockAuth.updateUser).toHaveBeenCalledWith({ password: 'brand-new-1' })
    expect(useAuthStore.getState().user).toEqual(USER)
  })

  it('can be cancelled', () => {
    render(<AccountModal onClose={() => {}} color={color} />)
    fireEvent.click(screen.getByRole('button', { name: 'Change my password' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('button', { name: 'Change my password' })).toBeInTheDocument()
  })
})
