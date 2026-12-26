// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react'

// Supabase is a mock: no account is made and no email is sent.
const mockAuth = { resetPasswordForEmail: vi.fn(), signInWithPassword: vi.fn(), signUp: vi.fn() }
vi.mock('../../lib/supabaseClient', () => ({ supabase: { auth: mockAuth } }))

const { default: AuthModal } = await import('./AuthModal')
const { default: useAuthStore } = await import('../../store/useAuthStore')
const { getColors } = await import('../../theme')

const color = getColors(false)

beforeEach(() => {
  vi.clearAllMocks()
  useAuthStore.setState({ user: null, initializing: false, authLoading: false, authError: null, recovery: null })
})

const typeEmail = (value) => fireEvent.change(screen.getByLabelText('Email'), { target: { value } })

describe('show password', () => {
  it('sign in has a Show button on the password box', () => {
    render(<AuthModal onClose={() => {}} color={color} />)
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret12' } })
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text')
    expect(screen.getByLabelText('Password')).toHaveValue('secret12')
  })

  it('create account has one too, and says how long a password has to be', () => {
    render(<AuthModal onClose={() => {}} color={color} initialMode="sign-up" />)
    expect(screen.getByRole('button', { name: 'Show password' })).toBeInTheDocument()
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('At least 6 characters.')
    expect(screen.getByLabelText('Password')).toHaveAttribute('minlength', '6')
  })
})

describe('forgot password', () => {
  it('is offered on sign in, and not on create account', () => {
    render(<AuthModal onClose={() => {}} color={color} />)
    expect(screen.getByRole('button', { name: 'Forgot password?' })).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: 'Create account' })[0]) // (the tab)
    expect(screen.queryByRole('button', { name: 'Forgot password?' })).not.toBeInTheDocument()
  })

  it('asks for an email address (kept from what was typed), sends the link, and says "Check your email"', async () => {
    mockAuth.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null })
    render(<AuthModal onClose={() => {}} color={color} />)
    typeEmail('me@example.com')
    fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }))

    expect(screen.getByText('Forgot your password?')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveValue('me@example.com')
    fireEvent.click(screen.getByRole('button', { name: 'Send me a link' }))

    await screen.findByText('Check your email')
    expect(mockAuth.resetPasswordForEmail).toHaveBeenCalledWith('me@example.com', { redirectTo: `${window.location.origin}/` })
    expect(screen.getByText(/If there is an account for me@example.com/)).toBeInTheDocument()
  })

  it('gives the same answer for an address with no account', async () => {
    mockAuth.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null }) // (what Supabase answers for both)
    const wording = async (address) => {
      const { unmount } = render(<AuthModal onClose={() => {}} color={color} />)
      typeEmail(address)
      fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }))
      fireEvent.click(screen.getByRole('button', { name: 'Send me a link' }))
      const status = await screen.findByRole('status')
      const text = status.textContent.replace(address, '<address>')
      unmount()
      return text
    }
    expect(await wording('known@example.com')).toBe(await wording('nobody@example.com'))
  })

  it('can send it again, and go back to sign in', async () => {
    mockAuth.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null })
    render(<AuthModal onClose={() => {}} color={color} />)
    typeEmail('me@example.com')
    fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }))
    fireEvent.click(screen.getByRole('button', { name: 'Send me a link' }))
    await screen.findByText('Check your email')

    fireEvent.click(screen.getByRole('button', { name: 'Send it again' }))
    await waitFor(() => expect(mockAuth.resetPasswordForEmail).toHaveBeenCalledTimes(2))

    fireEvent.click(screen.getByRole('button', { name: 'Back to sign in' }))
    expect(screen.getByRole('button', { name: 'Forgot password?' })).toBeInTheDocument()
  })

  it('says plainly what went wrong when the email could not be asked for, and lets the person try again', async () => {
    mockAuth.resetPasswordForEmail.mockResolvedValue({ data: null, error: { name: 'AuthRetryableFetchError', status: 0, message: 'Failed to fetch' } })
    render(<AuthModal onClose={() => {}} color={color} />)
    typeEmail('me@example.com')
    fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }))
    fireEvent.click(screen.getByRole('button', { name: 'Send me a link' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/check your connection/i)
    expect(screen.queryByText('Check your email')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Send me a link' })).toBeEnabled()
  })
})

describe('coming in', () => {
  const typeIn = (password = 'secret12') => {
    typeEmail('me@example.com')
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: password } })
  }

  it('signing in tells the screen once, and closes', async () => {
    mockAuth.signInWithPassword.mockResolvedValue({ error: null })
    const onSignedIn = vi.fn()
    const onClose = vi.fn()
    render(<AuthModal onClose={onClose} color={color} onSignedIn={onSignedIn} />)
    typeIn()
    fireEvent.submit(screen.getByLabelText('Email').closest('form'))
    await waitFor(() => expect(onSignedIn).toHaveBeenCalledTimes(1))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('tells the screen it is a sign-in through this form, even though Supabase reports the sign-in a moment before the form hears back', async () => {
    mockAuth.signInWithPassword.mockImplementation(async () => {
      useAuthStore.setState({ user: { id: 'u1', email: 'me@example.com' } }) // (the report comes first)
      await new Promise((resolve) => setTimeout(resolve, 20)) // (long enough for the screen to react to it)
      return { error: null }
    })
    const onSignedIn = vi.fn()
    const onClose = vi.fn()
    render(<AuthModal onClose={onClose} color={color} onSignedIn={onSignedIn} />)
    typeIn()
    fireEvent.submit(screen.getByLabelText('Email').closest('form'))
    await waitFor(() => expect(onSignedIn).toHaveBeenCalledTimes(1))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('a wrong password says so and does not tell the screen anyone is in', async () => {
    mockAuth.signInWithPassword.mockResolvedValue({ error: { message: 'Invalid login credentials' } })
    const onSignedIn = vi.fn()
    render(<AuthModal onClose={() => {}} color={color} onSignedIn={onSignedIn} />)
    typeIn('wrong-one')
    fireEvent.submit(screen.getByLabelText('Email').closest('form'))
    expect(await screen.findByText('Invalid login credentials')).toBeInTheDocument()
    expect(onSignedIn).not.toHaveBeenCalled()
  })

  it('after sign-up that needs an email, says the plan stays safe meanwhile, and stays open', async () => {
    mockAuth.signUp.mockResolvedValue({ data: { session: null }, error: null })
    const onSignedIn = vi.fn()
    const onClose = vi.fn()
    render(<AuthModal onClose={onClose} color={color} initialMode="sign-up" onSignedIn={onSignedIn} />)
    typeIn()
    fireEvent.submit(screen.getByLabelText('Email').closest('form'))
    expect(await screen.findByText(/Your plan stays safe in this browser meanwhile, and when you are back you can save it to your account\./)).toBeInTheDocument()
    expect(onSignedIn).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('closes quietly, without a second question, when the email link is followed in another tab and the person arrives signed in', async () => {
    mockAuth.signUp.mockResolvedValue({ data: { session: null }, error: null })
    const onSignedIn = vi.fn()
    const onClose = vi.fn()
    render(<AuthModal onClose={onClose} color={color} initialMode="sign-up" onSignedIn={onSignedIn} />)
    typeIn()
    fireEvent.submit(screen.getByLabelText('Email').closest('form'))
    await screen.findByText(/Your plan stays safe/)

    act(() => useAuthStore.setState({ user: { id: 'u1', email: 'me@example.com' } }))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onSignedIn).not.toHaveBeenCalled() // (the tab the link opened asks about the plan, so it is asked about once)
  })
})
