// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import Navbar from './Navbar'
import useHouseStore from '../../store/useHouseStore'
import useAuthStore from '../../store/useAuthStore'
import useDesignsStore from '../../store/useDesignsStore'
import useToastStore from '../../store/useToastStore'
import useHelpStore from '../../store/useHelpStore'
import { INITIAL_ROOMS } from '../../constants/initialLayout'

const USER = { id: 'user-1', email: 'a@b.com' }

beforeEach(() => {
  useHouseStore.setState({ rooms: INITIAL_ROOMS, activeLevel: 0, activeView: '2d', darkMode: false, lightTone: 'neutral', unit: 'm' })
  useAuthStore.setState({ user: null, initializing: false, signOut: vi.fn() })
  useDesignsStore.setState({
    activeDesignId: null,
    designs: [],
    fetchDesigns: vi.fn(),
  })
})

describe('Navbar "Open share link" button', () => {
  it('is hidden while signed out', () => {
    render(<Navbar />)
    expect(screen.queryByText(/Open share link/)).not.toBeInTheDocument()
  })

  it('is hidden when signed in but the active design is not public', () => {
    useAuthStore.setState({ user: USER })
    useDesignsStore.setState({
      activeDesignId: 'd1',
      designs: [{ id: 'd1', name: 'Mine', updated_at: '', is_public: false }],
    })
    render(<Navbar />)
    expect(screen.queryByText(/Open share link/)).not.toBeInTheDocument()
  })

  it('is hidden when no design is currently active, even if others are public', () => {
    useAuthStore.setState({ user: USER })
    useDesignsStore.setState({
      activeDesignId: null,
      designs: [{ id: 'd1', name: 'Mine', updated_at: '', is_public: true }],
    })
    render(<Navbar />)
    expect(screen.queryByText(/Open share link/)).not.toBeInTheDocument()
  })

  it('opens the active design\'s share link when it is public', () => {
    useAuthStore.setState({ user: USER })
    useDesignsStore.setState({
      activeDesignId: 'd1',
      designs: [{ id: 'd1', name: 'Mine', updated_at: '', is_public: true }],
    })
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => {})
    render(<Navbar />)

    fireEvent.click(screen.getByText(/Open share link/))

    expect(openSpy).toHaveBeenCalledWith(expect.stringContaining('?design=d1'), '_blank', 'noopener')
    openSpy.mockRestore()
  })

  it('fetches the design list on sign-in so it knows the active design\'s public status', () => {
    const fetchDesigns = vi.fn()
    useDesignsStore.setState({ fetchDesigns })
    useAuthStore.setState({ user: USER })

    render(<Navbar />)

    expect(fetchDesigns).toHaveBeenCalledWith(USER.id)
  })
})

describe('Navbar Share button', () => {
  it('is there for someone who is not signed in, and opens the sheet that makes a link', async () => {
    render(<Navbar />)
    fireEvent.click(screen.getByRole('button', { name: 'Share' }))
    expect(screen.getByText('Share this plan')).toBeInTheDocument()
    expect((await screen.findByLabelText('Share link')).value).toContain('#plan=')
  })

  it('closes with the sheet\'s close button', () => {
    render(<Navbar />)
    fireEvent.click(screen.getByRole('button', { name: 'Share' }))
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByText('Share this plan')).not.toBeInTheDocument()
  })

  it('"Create a free account" in the sheet opens the sign-up', async () => {
    render(<Navbar />)
    fireEvent.click(screen.getByRole('button', { name: 'Share' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Create a free account' }))
    expect(screen.queryByText('Share this plan')).not.toBeInTheDocument()
    expect(document.querySelector('[data-modal]')).not.toBeNull() // the account dialog (or, where no database is set up, its notice saying so)
  })
})

describe('Navbar Start over', () => {
  it('asks whether to start blank or from the sample, and does what is chosen', () => {
    useHouseStore.getState().addRoomOfKind('bedroom')
    render(<Navbar />)
    fireEvent.click(screen.getByRole('button', { name: 'Start over' }))
    fireEvent.click(screen.getByRole('button', { name: /A blank plan/ }))
    expect(useHouseStore.getState().rooms).toEqual([])
    expect(screen.queryByText(/This replaces the plan you have open now/)).not.toBeInTheDocument()
  })

  it('goes back to the sample home when that is chosen', () => {
    useHouseStore.getState().startBlank()
    render(<Navbar />)
    fireEvent.click(screen.getByRole('button', { name: 'Start over' }))
    fireEvent.click(screen.getByRole('button', { name: /The sample home/ }))
    expect(useHouseStore.getState().rooms.length).toBeGreaterThan(5)
  })

  it('forgets the open design either way, so the next Save makes a new one', () => {
    useDesignsStore.setState({ activeDesignId: 'd1', activeDesignName: 'Mine' })
    render(<Navbar />)
    fireEvent.click(screen.getByRole('button', { name: 'Start over' }))
    fireEvent.click(screen.getByRole('button', { name: /A blank plan/ }))
    expect(useDesignsStore.getState().activeDesignId).toBeNull()
  })
})

describe('Navbar Start over: saying what happened', () => {
  const startFrom = (name) => {
    render(<Navbar />)
    fireEvent.click(screen.getByRole('button', { name: 'Start over' }))
    fireEvent.click(screen.getByRole('button', { name }))
  }
  beforeEach(() => useToastStore.setState({ toast: null }))

  it('says so after a blank plot', () => {
    startFrom(/A blank plan/)
    expect(useToastStore.getState().toast.message).toBe('Started over with a blank plot')
  })

  it('says so after the sample home', () => {
    startFrom(/The sample home/)
    expect(useToastStore.getState().toast.message).toBe('Started over with the sample home')
  })

  it('names the ready-made home', () => {
    render(<Navbar />)
    fireEvent.click(screen.getByRole('button', { name: 'Start over' }))
    fireEvent.click(screen.getByRole('button', { name: /A ready-made home/ }))
    fireEvent.click(screen.getByRole('button', { name: /^Plan of the home\s*3 BHK/ }))
    expect(useToastStore.getState().toast.message).toBe('Started over with the 3 BHK home')
  })

  it('says nothing when it is cancelled', () => {
    render(<Navbar />)
    fireEvent.click(screen.getByRole('button', { name: 'Start over' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(useToastStore.getState().toast).toBeNull()
  })
})

describe('Navbar ready-made homes', () => {
  const openHomes = () => {
    fireEvent.click(screen.getByRole('button', { name: 'Start over' }))
    fireEvent.click(screen.getByRole('button', { name: /A ready-made home/ }))
  }

  it('lists a 1, 2, 3 and 4 BHK with the plot, the area and the room count of each', () => {
    useHouseStore.getState().setUnit('ft')
    render(<Navbar />)
    openHomes()
    expect(screen.getByRole('button', { name: /^Plan of the home\s*2 BHK/ })).toHaveTextContent('For a 30 × 40 ft plot')
    expect(screen.getByRole('button', { name: /^Plan of the home\s*2 BHK/ })).toHaveTextContent('1,200 sq ft · 10 rooms')
    ;['1 BHK', '2 BHK', '3 BHK', '4 BHK'].forEach((title) => expect(screen.getByText(title)).toBeInTheDocument())
    const four = screen.getByRole('button', { name: /^Plan of the home\s*4 BHK/ })
    expect(four).toHaveTextContent('For a 40 × 60 ft plot')
    expect(four).toHaveTextContent('2,400 sq ft · 17 rooms')
  })

  it('shows the plots in metres on a metric plan', () => {
    render(<Navbar />)
    openHomes()
    expect(screen.getByRole('button', { name: /^Plan of the home\s*2 BHK/ })).toHaveTextContent('For a 9.1 × 12.2 m plot')
    expect(screen.getByRole('button', { name: /^Plan of the home\s*2 BHK/ })).toHaveTextContent('111.5 m² · 10 rooms')
  })

  it('loads the home picked, closes, and forgets the open design so the next Save makes a new one', () => {
    useDesignsStore.setState({ activeDesignId: 'd1', activeDesignName: 'Mine' })
    render(<Navbar />)
    openHomes()
    fireEvent.click(screen.getByRole('button', { name: /^Plan of the home\s*3 BHK/ }))
    const names = useHouseStore.getState().rooms.map((r) => r.name)
    expect(names).toHaveLength(11)
    expect(names.filter((n) => /^Bedroom/.test(n))).toHaveLength(3)
    expect(useDesignsStore.getState().activeDesignId).toBeNull()
    expect(screen.queryByText('Ready-made homes')).not.toBeInTheDocument()
  })

  it('goes back to the three choices, and changes nothing until one is picked', () => {
    render(<Navbar />)
    openHomes()
    fireEvent.click(screen.getByRole('button', { name: '← Back' }))
    expect(screen.getByRole('button', { name: /A blank plan/ })).toBeInTheDocument()
    expect(useHouseStore.getState().rooms).toBe(INITIAL_ROOMS)
  })
})

describe('Navbar undo / redo buttons', () => {
  it('are disabled until there is something to undo, then step through the history', () => {
    useHouseStore.setState({ canUndo: false, canRedo: false })
    const { rerender } = render(<Navbar />)
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Redo' })).toBeDisabled()

    const undo = vi.fn()
    const redo = vi.fn()
    useHouseStore.setState({ canUndo: true, canRedo: true, undo, redo })
    rerender(<Navbar />)

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    fireEvent.click(screen.getByRole('button', { name: 'Redo' }))
    expect(undo).toHaveBeenCalledTimes(1)
    expect(redo).toHaveBeenCalledTimes(1)
  })
})

describe('Navbar lighting menu', () => {
  const open = () => fireEvent.click(screen.getByRole('button', { name: /Lighting/ }))

  it('is closed until the Lighting button is pressed', () => {
    render(<Navbar />)
    expect(screen.queryByRole('button', { name: /Warm/ })).not.toBeInTheDocument()
    open()
    expect(screen.getByRole('button', { name: /Neutral/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /Warm/ })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: /Cold/ })).toHaveAttribute('aria-pressed', 'false')
  })

  it('picks the warm or cold light and shows which one is on', () => {
    render(<Navbar />)
    open()
    fireEvent.click(screen.getByRole('button', { name: /Warm/ }))
    expect(useHouseStore.getState().lightTone).toBe('warm')
    expect(screen.getByRole('button', { name: /Warm/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /Neutral/ })).toHaveAttribute('aria-pressed', 'false')

    fireEvent.click(screen.getByRole('button', { name: /Cold/ }))
    expect(useHouseStore.getState().lightTone).toBe('cold')
  })

  it('turns dark mode on and off from the same menu, keeping the chosen colour', () => {
    render(<Navbar />)
    open()
    fireEvent.click(screen.getByRole('button', { name: /Cold/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Dark mode' }))
    expect(useHouseStore.getState()).toMatchObject({ darkMode: true, lightTone: 'cold' })
    fireEvent.click(screen.getByRole('button', { name: /Dark mode/ }))
    expect(useHouseStore.getState().darkMode).toBe(false)
  })

  it('closes on Escape and when you click elsewhere', () => {
    render(<Navbar />)
    open()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('button', { name: /Warm/ })).not.toBeInTheDocument()

    open()
    fireEvent.pointerDown(document.body)
    expect(screen.queryByRole('button', { name: /Warm/ })).not.toBeInTheDocument()
  })
})

describe('Navbar on the smallest phones', () => {
  const originalMatchMedia = window.matchMedia
  const logo = (container) => container.querySelector('img[src="/logo-small.png"]')
  const phoneWidths = (...matching) => {
    window.matchMedia = (query) => ({ matches: matching.includes(query), media: query, addEventListener: () => {}, removeEventListener: () => {} })
  }
  afterEach(() => {
    window.matchMedia = originalMatchMedia
  })

  it('keeps the logo on a usual phone', () => {
    phoneWidths('(max-width: 760px), (pointer: coarse) and (max-height: 500px)')
    const { container } = render(<Navbar />)
    expect(logo(container)).not.toBeNull()
  })

  it('drops the logo at 350px or less, so the ⋯ menu button is not pushed off the edge', () => {
    phoneWidths('(max-width: 760px), (pointer: coarse) and (max-height: 500px)', '(max-width: 350px)')
    const { container } = render(<Navbar />)
    expect(logo(container)).toBeNull()
    expect(screen.getByRole('button', { name: 'More options' })).toBeInTheDocument()
  })
})

describe('Navbar Account button', () => {
  it('is not there while signed out: the editor and the sample home need no account', () => {
    render(<Navbar />)
    expect(screen.queryByRole('button', { name: 'Account' })).not.toBeInTheDocument()
  })

  it('is there once signed in, and opens Account, which says who is signed in', () => {
    useAuthStore.setState({ user: USER })
    render(<Navbar />)
    fireEvent.click(screen.getByRole('button', { name: 'Account' }))
    expect(screen.getByText('Signed in as')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Download all my designs' })).toBeInTheDocument()
    expect(screen.getByText('Delete my account')).toBeInTheDocument()
  })

  it('is also the way on from My designs', () => {
    useAuthStore.setState({ user: USER })
    render(<Navbar />)
    fireEvent.click(screen.getByRole('button', { name: 'My designs' }))
    fireEvent.click(screen.getByRole('button', { name: 'Account…' }))
    expect(screen.getByText('Signed in as')).toBeInTheDocument()
    expect(screen.queryByText('Saved designs')).not.toBeInTheDocument() // (My designs closed)
  })
})

describe('Navbar Help button', () => {
  const originalMatchMedia = window.matchMedia
  beforeEach(() => useHelpStore.setState({ open: false }))
  afterEach(() => {
    window.matchMedia = originalMatchMedia
  })

  it('is in the wide bar for everyone, and opens the Help', () => {
    render(<Navbar />)
    fireEvent.click(screen.getByRole('button', { name: 'Help', exact: true }))
    expect(useHelpStore.getState().open).toBe(true)
  })

  it('is in the ⋯ menu on a phone too, and the menu closes when it is chosen', () => {
    window.matchMedia = (query) => ({ matches: query === '(max-width: 760px), (pointer: coarse) and (max-height: 500px)', media: query, addEventListener: () => {}, removeEventListener: () => {} })
    render(<Navbar />)
    expect(screen.queryByRole('button', { name: 'Help', exact: true })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'More options' }))
    fireEvent.click(screen.getByRole('button', { name: 'Help', exact: true }))
    expect(useHelpStore.getState().open).toBe(true)
    expect(screen.queryByRole('button', { name: 'Help', exact: true })).not.toBeInTheDocument()
  })

  it('leaves no tips or explaining line in the bar: the Help has them', () => {
    const { container } = render(<Navbar />)
    expect(container.textContent).not.toMatch(/Click a room|drag|Tip/i)
  })
})
