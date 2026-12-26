// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'

// Supabase is a mock: no account is made and nothing is sent anywhere. These tests are about how the app greets someone who has just
// come in (by the form, or by the link in the email that confirms an account) while a plan is on screen.
const mockAuth = { getSession: vi.fn(), onAuthStateChange: vi.fn(), signOut: vi.fn() }
vi.mock('../lib/supabaseClient', () => ({ supabase: { auth: mockAuth } }))

const mockReset = vi.fn()
vi.mock('./useDesignsStore', () => ({ default: { getState: () => ({ reset: mockReset }) } }))

const { default: useAuthStore } = await import('./useAuthStore')
const { default: usePlanPromptStore } = await import('./usePlanPromptStore')

const USER = { id: 'u1', email: 'a@b.com' }
let emit // the handler the store gave to onAuthStateChange
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

beforeEach(() => {
  vi.clearAllMocks()
  usePlanPromptStore.setState({ intent: null })
  useAuthStore.setState({ user: null, initializing: true, authLoading: false, authError: null, recovery: null })
  mockAuth.onAuthStateChange.mockImplementation((cb) => {
    emit = cb
    return { data: { subscription: { unsubscribe: vi.fn() } } }
  })
  window.history.replaceState(null, '', '/')
})

describe('arriving from the email that confirms an account', () => {
  it('asks what to do with the plan on screen, and takes the link out of the address so a refresh does not ask again', async () => {
    window.history.replaceState(null, '', '/#access_token=abc&refresh_token=def&token_type=bearer&type=signup')
    mockAuth.getSession.mockResolvedValue({ data: { session: { user: USER } } })

    useAuthStore.getState().init({ kind: 'confirmed' })
    await settle()

    expect(useAuthStore.getState().user).toEqual(USER)
    expect(usePlanPromptStore.getState().intent).toBe('ask')
    expect(window.location.hash).toBe('')
  })

  it('asks nothing when the link did not leave anyone signed in', async () => {
    mockAuth.getSession.mockResolvedValue({ data: { session: null } })
    useAuthStore.getState().init({ kind: 'confirmed' })
    await settle()
    expect(usePlanPromptStore.getState().intent).toBeNull()
  })

  it('asks nothing of someone who simply reloads the page while signed in', async () => {
    mockAuth.getSession.mockResolvedValue({ data: { session: { user: USER } } })
    useAuthStore.getState().init(null)
    await settle()
    emit('SIGNED_IN', { user: USER }) // (Supabase says this again when a tab comes back into view)
    expect(usePlanPromptStore.getState().intent).toBeNull()
  })
})

describe('what an auth change clears', () => {
  it('clears the account\'s designs on a sign-out', () => {
    mockAuth.getSession.mockResolvedValue({ data: { session: null } })
    useAuthStore.getState().init(null)
    emit('SIGNED_OUT', null)
    expect(mockReset).toHaveBeenCalledTimes(1)
  })

  it('does not clear anything for the first report that nobody is signed in (a shared design may already be open by then)', () => {
    mockAuth.getSession.mockResolvedValue({ data: { session: null } })
    useAuthStore.getState().init(null)
    emit('INITIAL_SESSION', null)
    expect(mockReset).not.toHaveBeenCalled()
  })
})

describe('a password-reset link brings someone in', () => {
  it('asks about the plan on screen once they leave the choose-a-password screen, signed in', () => {
    useAuthStore.setState({ user: USER, recovery: 'set-password' })
    useAuthStore.getState().dismissRecovery()
    expect(usePlanPromptStore.getState().intent).toBe('ask')
  })

  it('asks nothing when the link did not work', () => {
    useAuthStore.setState({ user: null, recovery: 'link-problem' })
    useAuthStore.getState().dismissRecovery()
    expect(usePlanPromptStore.getState().intent).toBeNull()
  })
})
