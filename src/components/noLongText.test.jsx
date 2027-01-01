// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'

// The top bar, the dialogs and the account screens keep their explaining for the Help (src/constants/helpMoved/dialogs.js):
// no paragraph or line in them runs past LIMIT letters. Messages about the person's own data (an error, a confirmation) are
// short too, so this catches a long explainer creeping back in. Each screen is looked at in its usual state, and in the state
// that says something about the person's data (not saved, unkept rates, a link that cannot be opened). There are no exceptions:
// a line that has to be longer belongs in the Help.
const LIMIT = 100

// Supabase is a mock: no account is made and nothing is sent anywhere.
const mockAuth = { resetPasswordForEmail: vi.fn(), signInWithPassword: vi.fn(), signUp: vi.fn(), updateUser: vi.fn(), signOut: vi.fn() }
vi.mock('../lib/supabaseClient', () => ({ supabase: { auth: mockAuth, rpc: vi.fn() } }))
vi.mock('../utils/qrCode', () => ({ qrPng: vi.fn(async () => 'data:image/png;base64,QRCODE') }))

const { default: Navbar } = await import('./ui/Navbar')
const { default: StartScreen } = await import('./ui/StartScreen')
const { default: StartOverModal } = await import('./ui/StartOverModal')
const { default: OpenDesignModal } = await import('./ui/OpenDesignModal')
const { default: BriefDialog } = await import('./ui/BriefDialog')
const { default: CostEstimateDialog } = await import('./ui/CostEstimateDialog')
const { default: QuantitiesDialog } = await import('./ui/QuantitiesDialog')
const { default: OfflineNote } = await import('./ui/OfflineNote')
const { default: SharedDesignBanner } = await import('./ui/SharedDesignBanner')
const { default: AuthModal } = await import('./auth/AuthModal')
const { default: AccountModal } = await import('./auth/AccountModal')
const { default: DesignsPanel } = await import('./auth/DesignsPanel')
const { default: PlanLinkSheet } = await import('./auth/PlanLinkSheet')
const { default: ShareSheet } = await import('./auth/ShareSheet')
const { default: KeepPlanPrompt } = await import('./auth/KeepPlanPrompt')
const { default: useAuthStore } = await import('../store/useAuthStore')
const { default: useDesignsStore } = await import('../store/useDesignsStore')
const { default: useHouseStore } = await import('../store/useHouseStore')
const { default: usePlanPromptStore } = await import('../store/usePlanPromptStore')
const { INITIAL_ROOMS } = await import('../constants/initialLayout')
const { getColors } = await import('../theme')

const color = getColors(false)
const USER = { id: 'user-1', email: 'me@example.com' }
const none = () => {}

// What each element says in its own words (not what is inside the elements under it), joined and with the spaces tidied.
const longLines = (root = document.body) => {
  const found = []
  const walk = (el) => {
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').replace(/\s+/g, ' ').trim()
    if (own.length > LIMIT) found.push(`${own.length}: ${own}`)
    ;[...el.children].forEach(walk)
  }
  walk(root)
  return found
}
const settle = () => act(async () => { await Promise.resolve() })

beforeEach(() => {
  localStorage.clear()
  vi.clearAllMocks()
  Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } })
  useAuthStore.setState({ user: null, initializing: false, authLoading: false, authError: null, recovery: null })
  useHouseStore.setState({ rooms: INITIAL_ROOMS, plot: null, unit: 'ft', activeView: '2d', activeLevel: 0, walking: false, brief: null, darkMode: false })
  useDesignsStore.setState({ designs: [], activeDesignId: null, activeDesignName: null, sharedDesign: null, sharedDesignError: null, savedRooms: null, loadingDesigns: false, designsError: null, fetchDesigns: vi.fn() })
})
afterEach(() => {
  cleanup()
  delete navigator.share
})

describe('no long explaining text in the bar, the dialogs and the account screens', () => {
  it('the top bar, signed out and signed in', () => {
    render(<Navbar />)
    expect(longLines()).toEqual([])
    cleanup()
    useAuthStore.setState({ user: USER })
    render(<Navbar />)
    expect(longLines()).toEqual([])
  })

  it('the first-visit start screen', () => {
    render(<StartScreen />)
    expect(screen.getByText('Welcome to HomeVision')).toBeInTheDocument()
    expect(longLines()).toEqual([])
  })

  it('Start over: signed out, and signed in with changes that are not saved', () => {
    render(<StartOverModal onClose={none} onSample={none} onBlank={none} color={color} />)
    expect(longLines()).toEqual([])
    cleanup()
    useAuthStore.setState({ user: USER })
    useDesignsStore.setState({ activeDesignId: 'd1', activeDesignName: 'Mine', savedRooms: [] })
    render(<StartOverModal onClose={none} onSample={none} onBlank={none} color={color} />)
    expect(longLines()).toEqual([])
  })

  it('Open a shared design, the brief, the cost estimate and the shopping list', () => {
    const screens = [
      <OpenDesignModal key="open" onClose={none} color={color} />,
      <BriefDialog key="brief" onClose={none} color={color} />,
      <CostEstimateDialog key="cost" onClose={none} color={color} />,
      <QuantitiesDialog key="quantities" onClose={none} color={color} />,
    ]
    screens.forEach((ui) => {
      render(ui)
      expect(longLines()).toEqual([])
      cleanup()
    })
  })

  it('the cost estimate with rates typed, and with a browser that would not keep them', () => {
    render(<CostEstimateDialog onClose={none} color={color} />)
    fireEvent.change(screen.getByLabelText('Wood planks floor, low rate per sq ft'), { target: { value: '100' } })
    expect(document.querySelector('[data-range]')).not.toBeNull()
    expect(longLines()).toEqual([])
    cleanup()
    localStorage.clear()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full') })
    render(<CostEstimateDialog onClose={none} color={color} />)
    fireEvent.change(screen.getByLabelText('Wood planks floor, low rate per sq ft'), { target: { value: '100' } })
    expect(screen.getByText(/This browser would not keep them/)).toBeInTheDocument()
    expect(longLines()).toEqual([])
    vi.restoreAllMocks()
  })

  it('the lines about a shared design that cannot be opened, or a link that is not a link', async () => {
    render(<OpenDesignModal onClose={none} color={color} />)
    fireEvent.change(screen.getByLabelText('Design link'), { target: { value: 'not a link at all' } })
    fireEvent.submit(screen.getByLabelText('Design link').closest('form'))
    expect(await screen.findByText(/isn't a HomeVision link/)).toBeInTheDocument()
    expect(longLines()).toEqual([])
    cleanup()
    useDesignsStore.setState({ sharedDesignError: "This design isn't available: it was unshared or deleted, or its link expired." })
    render(<SharedDesignBanner />)
    expect(screen.getByText(/isn't available/)).toBeInTheDocument()
    expect(longLines()).toEqual([])
  })

  it('the notes that appear offline and beside a shared design', () => {
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true })
    render(<OfflineNote />)
    act(() => window.dispatchEvent(new Event('offline')))
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(longLines()).toEqual([])
    cleanup()
    delete navigator.onLine
    useDesignsStore.setState({ sharedDesign: { id: 'shared-1', name: "Jane's Apartment" }, saveDesign: vi.fn(), clearSharedDesign: vi.fn() })
    render(<SharedDesignBanner />)
    expect(longLines()).toEqual([])
  })

  it('sign in, create account, forgot password, and Account', () => {
    ;['sign-in', 'sign-up'].forEach((initialMode) => {
      render(<AuthModal onClose={none} color={color} initialMode={initialMode} />)
      expect(longLines()).toEqual([])
      cleanup()
    })
    render(<AuthModal onClose={none} color={color} />)
    fireEvent.click(screen.getByRole('button', { name: /Forgot/ }))
    expect(longLines()).toEqual([])
    cleanup()
    useAuthStore.setState({ user: USER })
    useDesignsStore.setState({ designs: [{ id: 'd1', name: 'One' }], readAllDesigns: vi.fn() })
    render(<AccountModal onClose={none} color={color} />)
    expect(longLines()).toEqual([])
  })

  it('My designs, empty and with designs', () => {
    useAuthStore.setState({ user: USER })
    render(<DesignsPanel onClose={none} color={color} />)
    expect(longLines()).toEqual([])
    cleanup()
    useDesignsStore.setState({ designs: [{ id: 'd1', name: 'First floor', updated_at: '2026-01-01T00:00:00Z' }] })
    render(<DesignsPanel onClose={none} color={color} />)
    expect(longLines()).toEqual([])
  })

  it('the sheets that share a plan, signed out and signed in', async () => {
    render(<PlanLinkSheet onClose={none} onNeedAccount={none} color={color} />)
    expect(await screen.findByLabelText('Share link')).toBeInTheDocument()
    expect(longLines()).toEqual([])
    cleanup()
    useAuthStore.setState({ user: USER })
    useDesignsStore.setState({ designs: [{ id: 'd1', name: 'My flat', updated_at: '2026-01-01T00:00:00Z', is_public: true }] })
    render(<ShareSheet designId="d1" onClose={none} color={color} />)
    expect(await screen.findByLabelText('Share link')).toBeInTheDocument()
    await settle()
    expect(longLines()).toEqual([])
  })

  it('what is said to someone who has just signed in with a plan on screen', () => {
    useAuthStore.setState({ user: USER })
    useHouseStore.setState({ rooms: [{ id: 'r1', name: 'My study', x: 0, y: 0, width: 4, height: 3 }, { id: 'r2', name: 'My hall', x: 4, y: 0, width: 3, height: 3 }] })
    useDesignsStore.setState({ designs: [{ id: 'd1', name: 'Old flat', updated_at: '2026-01-01T00:00:00Z' }], plans: {}, loadPlans: vi.fn(), saveCurrentDesign: vi.fn() })
    render(<KeepPlanPrompt />)
    act(() => usePlanPromptStore.getState().ask('ask'))
    expect(screen.getByText('Your plan is still here')).toBeInTheDocument()
    expect(longLines()).toEqual([])
  })

  it('sees a long line when there is one (so the checks above can fail)', () => {
    render(<p>{'word '.repeat(30)}</p>)
    expect(longLines()).toHaveLength(1)
  })
})
