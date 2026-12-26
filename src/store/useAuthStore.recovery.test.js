// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'

// Supabase is a mock: no account is made and nothing is sent anywhere. These tests are about what the app does with each answer.
const mockAuth = {
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
}
vi.mock('../lib/supabaseClient', () => ({ supabase: { auth: mockAuth } }))

const mockReset = vi.fn()
vi.mock('./useDesignsStore', () => ({ default: { getState: () => ({ reset: mockReset }) } }))

const { default: useAuthStore } = await import('./useAuthStore')

const USER = { id: 'u1', email: 'a@b.com' }
let emit // the handler the store gave to onAuthStateChange

beforeEach(() => {
  vi.clearAllMocks()
  useAuthStore.setState({ user: null, initializing: true, authLoading: false, authError: null, recovery: null })
  mockAuth.onAuthStateChange.mockImplementation((cb) => {
    emit = cb
    return { data: { subscription: { unsubscribe: vi.fn() } } }
  })
})

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('requestPasswordReset', () => {
  it('asks Supabase for the email, sending the link back to this site, and trims the address', async () => {
    mockAuth.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null })

    const { ok } = await useAuthStore.getState().requestPasswordReset('  a@b.com ')

    expect(ok).toBe(true)
    expect(mockAuth.resetPasswordForEmail).toHaveBeenCalledWith('a@b.com', { redirectTo: `${window.location.origin}/` })
    expect(useAuthStore.getState().authError).toBeNull()
    expect(useAuthStore.getState().authLoading).toBe(false)
  })

  it('answers the same for an address with no account (Supabase does too, so it is not a failure)', async () => {
    mockAuth.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null })
    const known = await useAuthStore.getState().requestPasswordReset('known@b.com')
    const unknown = await useAuthStore.getState().requestPasswordReset('nobody@b.com')
    expect(unknown).toEqual(known)
    expect(useAuthStore.getState().authError).toBeNull()
  })

  it('counts "asked again too soon" as sent, so the answer does not show which addresses have accounts', async () => {
    mockAuth.resetPasswordForEmail.mockResolvedValue({ data: null, error: { status: 429, code: 'over_email_send_rate_limit', message: 'For security purposes, you can only request this after 30 seconds.' } })
    const { ok } = await useAuthStore.getState().requestPasswordReset('a@b.com')
    expect(ok).toBe(true)
    expect(useAuthStore.getState().authError).toBeNull()
  })

  it('says plainly why it failed when it was offline, in words that are not the server\'s', async () => {
    mockAuth.resetPasswordForEmail.mockResolvedValue({ data: null, error: { name: 'AuthRetryableFetchError', status: 0, message: 'Failed to fetch' } })
    const { ok } = await useAuthStore.getState().requestPasswordReset('a@b.com')
    expect(ok).toBe(false)
    expect(useAuthStore.getState().authError).toMatch(/connection/)
  })

  it('does not crash when the request cannot be made at all', async () => {
    mockAuth.resetPasswordForEmail.mockRejectedValue(new TypeError('Failed to fetch'))
    const { ok } = await useAuthStore.getState().requestPasswordReset('a@b.com')
    expect(ok).toBe(false)
    expect(useAuthStore.getState().authLoading).toBe(false)
    expect(useAuthStore.getState().authError).toBeTruthy()
  })
})

describe('updatePassword', () => {
  it('sets the new password, and the person stays signed in', async () => {
    useAuthStore.setState({ user: USER })
    mockAuth.updateUser.mockResolvedValue({ data: { user: USER }, error: null })

    const result = await useAuthStore.getState().updatePassword('brand-new-1')

    expect(result).toEqual({ ok: true, expired: false })
    expect(mockAuth.updateUser).toHaveBeenCalledWith({ password: 'brand-new-1' })
    expect(mockAuth.signOut).not.toHaveBeenCalled()
    expect(useAuthStore.getState().user).toEqual(USER)
    expect(useAuthStore.getState().authError).toBeNull()
  })

  it('says when the sign-in behind the form has run out (an old link)', async () => {
    mockAuth.updateUser.mockResolvedValue({ data: { user: null }, error: { name: 'AuthSessionMissingError', message: 'Auth session missing!' } })
    const result = await useAuthStore.getState().updatePassword('brand-new-1')
    expect(result).toEqual({ ok: false, expired: true })
    expect(useAuthStore.getState().authError).toMatch(/new link|sign in again/)
  })

  it('says why in plain words when the password is refused', async () => {
    mockAuth.updateUser.mockResolvedValue({ data: { user: null }, error: { code: 'same_password', message: 'New password should be different from the old password.' } })
    const result = await useAuthStore.getState().updatePassword('same-as-before')
    expect(result.ok).toBe(false)
    expect(useAuthStore.getState().authError).toMatch(/already have/)
  })
})

describe('arriving from an email link', () => {
  it('asks for a new password when a reset link has signed the person in', async () => {
    mockAuth.getSession.mockResolvedValue({ data: { session: { user: USER } } })
    useAuthStore.getState().init({ kind: 'recovery' })
    await settle()
    expect(useAuthStore.getState()).toMatchObject({ user: USER, initializing: false, recovery: 'set-password' })
  })

  it('says the link no longer works when a reset link brought no sign-in with it', async () => {
    mockAuth.getSession.mockResolvedValue({ data: { session: null } })
    useAuthStore.getState().init({ kind: 'recovery' })
    await settle()
    expect(useAuthStore.getState().recovery).toBe('link-problem')
    expect(useAuthStore.getState().user).toBeNull()
  })

  it('says the link no longer works for an expired or used one, and keeps saying it through Supabase\'s own first answer', async () => {
    mockAuth.getSession.mockResolvedValue({ data: { session: null } })
    useAuthStore.getState().init({ kind: 'problem' })
    expect(useAuthStore.getState().recovery).toBe('link-problem')
    emit('INITIAL_SESSION', null) // (Supabase says "nobody is signed in" when it starts)
    await settle()
    expect(useAuthStore.getState().recovery).toBe('link-problem')
  })

  it('also asks for a new password when Supabase says a reset link was opened (the event is the sure sign)', async () => {
    mockAuth.getSession.mockResolvedValue({ data: { session: null } })
    useAuthStore.getState().init(null)
    emit('PASSWORD_RECOVERY', { user: USER })
    expect(useAuthStore.getState()).toMatchObject({ user: USER, recovery: 'set-password' })
  })

  it('does nothing special for an ordinary page load, so the editor opens as it always has', async () => {
    mockAuth.getSession.mockResolvedValue({ data: { session: null } })
    useAuthStore.getState().init(null)
    emit('INITIAL_SESSION', null)
    await settle()
    expect(useAuthStore.getState()).toMatchObject({ user: null, initializing: false, recovery: null })
  })

  it('leaves the screen when it is dismissed, and when the person signs out', async () => {
    mockAuth.getSession.mockResolvedValue({ data: { session: { user: USER } } })
    useAuthStore.getState().init({ kind: 'recovery' })
    await settle()
    useAuthStore.getState().dismissRecovery()
    expect(useAuthStore.getState().recovery).toBeNull()
    expect(useAuthStore.getState().user).toEqual(USER) // (still signed in)

    useAuthStore.setState({ recovery: 'set-password' })
    emit('SIGNED_OUT', null)
    expect(useAuthStore.getState().recovery).toBeNull()
  })

  it('moves to "the link no longer works" when the sign-in runs out while choosing', () => {
    useAuthStore.setState({ recovery: 'set-password' })
    useAuthStore.getState().linkExpired()
    expect(useAuthStore.getState().recovery).toBe('link-problem')
  })
})
