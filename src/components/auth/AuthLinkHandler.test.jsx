// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

// Supabase is a mock: no account is made and no email is sent.
const mockAuth = { resetPasswordForEmail: vi.fn(), updateUser: vi.fn(), signInWithPassword: vi.fn(), signUp: vi.fn() }
vi.mock('../../lib/supabaseClient', () => ({ supabase: { auth: mockAuth } }))

const { default: AuthLinkHandler } = await import('./AuthLinkHandler')
const { default: useAuthStore } = await import('../../store/useAuthStore')

const USER = { id: 'u1', email: 'me@example.com' }

beforeEach(() => {
  vi.clearAllMocks()
  useAuthStore.setState({ user: null, initializing: false, authLoading: false, authError: null, recovery: null })
})

const typePasswords = (first, second = first) => {
  fireEvent.change(screen.getByLabelText('New password'), { target: { value: first } })
  fireEvent.change(screen.getByLabelText('Type it again'), { target: { value: second } })
}

describe('when no email link was opened', () => {
  it('shows nothing, so the editor and the sample home open as they always have', () => {
    const { container } = render(<AuthLinkHandler />)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('a reset link that worked', () => {
  beforeEach(() => useAuthStore.setState({ user: USER, recovery: 'set-password' }))

  it('asks for a new password, saying who it is for, with a Show button on both boxes', () => {
    render(<AuthLinkHandler />)
    expect(screen.getByText('Choose a new password')).toBeInTheDocument()
    expect(screen.getByText('me@example.com')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Show password' })).toHaveLength(2)
  })

  it('saves the new password, says so, says the person is signed in, and then closes', async () => {
    mockAuth.updateUser.mockResolvedValue({ data: { user: USER }, error: null })
    render(<AuthLinkHandler />)
    typePasswords('brand-new-1')
    fireEvent.click(screen.getByRole('button', { name: 'Save new password' }))

    expect(await screen.findByText('Password changed')).toBeInTheDocument()
    expect(mockAuth.updateUser).toHaveBeenCalledWith({ password: 'brand-new-1' })
    expect(screen.getByRole('status')).toHaveTextContent(/signed in as me@example.com/)
    expect(useAuthStore.getState().user).toEqual(USER)

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(useAuthStore.getState().recovery).toBeNull()
  })

  it('does not ask the server when the password is too short, and says how long it needs to be', () => {
    render(<AuthLinkHandler />)
    typePasswords('abc')
    fireEvent.click(screen.getByRole('button', { name: 'Save new password' }))
    expect(screen.getByRole('alert')).toHaveTextContent('at least 6 characters')
    expect(mockAuth.updateUser).not.toHaveBeenCalled()
  })

  it('does not ask the server when the two boxes differ', () => {
    render(<AuthLinkHandler />)
    typePasswords('brand-new-1', 'brand-new-2')
    fireEvent.click(screen.getByRole('button', { name: 'Save new password' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/don't match/)
    expect(mockAuth.updateUser).not.toHaveBeenCalled()
  })

  it('shows what the server says in plain words, and keeps what was typed so it can be fixed', async () => {
    mockAuth.updateUser.mockResolvedValue({ data: { user: null }, error: { code: 'same_password', message: 'New password should be different from the old password.' } })
    render(<AuthLinkHandler />)
    typePasswords('old-one-1')
    fireEvent.click(screen.getByRole('button', { name: 'Save new password' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/already have/)
    expect(screen.getByLabelText('New password')).toHaveValue('old-one-1')
  })

  it('moves to "this link doesn\'t work" when the link\'s sign-in has run out while the form was open', async () => {
    mockAuth.updateUser.mockResolvedValue({ data: { user: null }, error: { name: 'AuthSessionMissingError', message: 'Auth session missing!' } })
    render(<AuthLinkHandler />)
    typePasswords('brand-new-1')
    fireEvent.click(screen.getByRole('button', { name: 'Save new password' }))
    expect(await screen.findByText("This link doesn't work")).toBeInTheDocument()
  })

  it('"Not now" leaves the form: the person is signed in either way', () => {
    render(<AuthLinkHandler />)
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }))
    expect(useAuthStore.getState().recovery).toBeNull()
    expect(useAuthStore.getState().user).toEqual(USER)
    expect(mockAuth.updateUser).not.toHaveBeenCalled()
  })
})

describe('a link that has expired or been used', () => {
  beforeEach(() => useAuthStore.setState({ user: null, recovery: 'link-problem' }))

  it('says so plainly and offers to send another, with no dead end', () => {
    render(<AuthLinkHandler />)
    expect(screen.getByText("This link doesn't work")).toBeInTheDocument()
    expect(screen.getByText(/expired, or it has already been used/)).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Send me a link' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign in instead' })).toBeInTheDocument()
  })

  it('sends a new link, and says "Check your email"', async () => {
    mockAuth.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null })
    render(<AuthLinkHandler />)
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'me@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send me a link' }))
    expect(await screen.findByText('Check your email')).toBeInTheDocument()
    expect(mockAuth.resetPasswordForEmail).toHaveBeenCalledWith('me@example.com', expect.any(Object))
  })

  it('"Sign in instead" opens the sign-in form', () => {
    render(<AuthLinkHandler />)
    fireEvent.click(screen.getByRole('button', { name: 'Sign in instead' }))
    expect(screen.getByRole('button', { name: 'Forgot password?' })).toBeInTheDocument()
  })

  it('closes with its ×, and the editor is as it was', async () => {
    render(<AuthLinkHandler />)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(useAuthStore.getState().recovery).toBeNull())
  })
})
