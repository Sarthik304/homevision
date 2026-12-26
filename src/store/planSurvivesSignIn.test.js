// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Everything on Supabase is a mock: no account is made and nothing is sent. The question here is only whether the plan someone was
// working on signed out is still there, on screen and in this browser, after every step of signing up and in.
const mockAuth = { getSession: vi.fn(), onAuthStateChange: vi.fn(), signUp: vi.fn(), signInWithPassword: vi.fn(), signOut: vi.fn() }
const mockFrom = vi.fn()
vi.mock('../lib/supabaseClient', () => ({ supabase: { auth: mockAuth, from: (...args) => mockFrom(...args) } }))

const { default: useAuthStore } = await import('./useAuthStore')
const { default: useDesignsStore } = await import('./useDesignsStore')
const { default: useHouseStore } = await import('./useHouseStore')
const { default: installAutosave } = await import('./installAutosave')
const { readAutosave, writeAutosave } = await import('../utils/autosave')

const USER = { id: 'u1', email: 'a@b.com' }
const mine = [
  { id: 'r1', name: 'My study', x: 0, y: 0, width: 4, height: 3, walls: { top: true, bottom: true, left: true, right: true } },
  { id: 'r2', name: 'My hall', x: 4, y: 0, width: 3, height: 3, walls: { top: true, bottom: true, left: true, right: true } },
]
const names = (rooms) => rooms.map((room) => room.name)
let emit
let stop
const settle = () => new Promise((resolve) => setTimeout(resolve, 20))

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  mockAuth.getSession.mockResolvedValue({ data: { session: null } })
  mockAuth.onAuthStateChange.mockImplementation((cb) => {
    emit = cb
    return { data: { subscription: { unsubscribe: vi.fn() } } }
  })
  // a list of designs read for the account: one saved design already there
  mockFrom.mockReturnValue({ select: () => ({ eq: () => ({ order: async () => ({ data: [{ id: 'd1', name: 'Old flat', updated_at: '2026-01-01T00:00:00Z', is_public: false }], error: null }) }) }) })
  useAuthStore.setState({ user: null, initializing: true, authLoading: false, authError: null, recovery: null })
  useDesignsStore.getState().reset()
  useHouseStore.setState({ rooms: mine })
  stop = installAutosave(0)
})
afterEach(() => stop())

describe('the plan made signed out', () => {
  it('stays on screen and in this browser through sign-up, the wait for the email, sign-in, a saved-designs read and sign-out', async () => {
    writeAutosave(useHouseStore.getState()) // (what the browser keeps once the plan has been edited)
    const onScreen = useHouseStore.getState().rooms

    useAuthStore.getState().init(null)
    await settle()
    emit('INITIAL_SESSION', null)

    mockAuth.signUp.mockResolvedValue({ data: { session: null }, error: null }) // (the email has to be confirmed first)
    const signedUp = await useAuthStore.getState().signUp('a@b.com', 'secret1')
    expect(signedUp).toEqual({ ok: true, needsConfirmation: true })
    await settle()
    expect(useHouseStore.getState().rooms).toBe(onScreen)
    expect(names(readAutosave().rooms)).toEqual(['My study', 'My hall'])

    // back from the email: signed in, and the account's own designs are read
    emit('SIGNED_IN', { user: USER })
    await useDesignsStore.getState().fetchDesigns(USER.id)
    await settle()
    expect(useHouseStore.getState().rooms).toBe(onScreen) // (reading the list of designs does not open one)
    expect(useDesignsStore.getState().designs).toHaveLength(1)
    expect(useDesignsStore.getState().savedRooms).toBeNull() // (so the plan counts as not yet saved: the app asks about it)
    expect(names(readAutosave().rooms)).toEqual(['My study', 'My hall'])

    // signing in again as someone who already has designs, then out
    mockAuth.signInWithPassword.mockResolvedValue({ error: null })
    await useAuthStore.getState().signIn('a@b.com', 'secret1')
    emit('SIGNED_OUT', null)
    await settle()
    expect(useHouseStore.getState().rooms).toBe(onScreen)
    expect(names(readAutosave().rooms)).toEqual(['My study', 'My hall'])
  })
})
