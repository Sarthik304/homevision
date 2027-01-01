// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import HelpDialog from './HelpDialog'
import Navbar from './Navbar'
import useHelpStore from '../../store/useHelpStore'
import useHouseStore from '../../store/useHouseStore'
import useAuthStore from '../../store/useAuthStore'
import useTourStore from '../../store/useTourStore'
import useShortcutsHelp from '../../store/useShortcutsHelp'
import { HELP_GROUPS, HELP_TOPICS } from '../../constants/helpTopics'

const search = () => screen.getByRole('searchbox', { name: 'Search the help' })
const type = (text) => fireEvent.change(search(), { target: { value: text } })
const answerOf = (id) => HELP_TOPICS.find((t) => t.id === id).answer

beforeEach(() => {
  useHelpStore.setState({ open: true, request: null })
  useHouseStore.setState({ activeView: '2d' })
  useAuthStore.setState({ user: null })
  useTourStore.setState({ active: false })
  useShortcutsHelp.setState({ open: false })
})

describe('HelpDialog', () => {
  it('is a dialog named Help, and shows nothing when it is closed', () => {
    const { rerender } = render(<HelpDialog />)
    expect(screen.getByRole('dialog', { name: 'Help' })).toBeInTheDocument()
    act(() => useHelpStore.getState().hide())
    rerender(<HelpDialog />)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('lists the headings before anything is typed, the first one open and every answer folded', () => {
    render(<HelpDialog />)
    expect(screen.getByRole('status')).toHaveTextContent(`${HELP_TOPICS.length} short answers`)
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    HELP_GROUPS.forEach((group) => expect(headings.some((h) => h.startsWith(group))).toBe(true))
    expect(screen.getAllByRole('button', { name: new RegExp(`^${HELP_GROUPS[0]}`) })[0]).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getAllByRole('button', { name: new RegExp(`^${HELP_GROUPS[1]}`) })[0]).toHaveAttribute('aria-expanded', 'false')
    const first = HELP_TOPICS.filter((t) => t.group === HELP_GROUPS[0])
    first.forEach((t) => expect(screen.getByRole('button', { name: t.title })).toHaveAttribute('aria-expanded', 'false'))
    expect(screen.queryByRole('button', { name: HELP_TOPICS.find((t) => t.group === HELP_GROUPS[1]).title })).toBeNull() // (a closed heading lists nothing)
    expect(screen.queryByText(answerOf('share'))).toBeNull()
  })

  it('opens a heading, then a topic, and folds the topic again', () => {
    render(<HelpDialog />)
    fireEvent.click(screen.getByRole('button', { name: /^Saving and sharing/ }))
    const button = screen.getByRole('button', { name: /How do I share my plan/ })
    fireEvent.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText(answerOf('share'))).toBeInTheDocument()
    fireEvent.click(button)
    expect(screen.queryByText(answerOf('share'))).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /^Saving and sharing/ }))
    expect(screen.queryByRole('button', { name: /How do I share my plan/ })).toBeNull()
  })

  it('answers a typed question, with the best answer open at once', () => {
    render(<HelpDialog />)
    type('How do I ADD a Door?')
    expect(screen.getByText(answerOf('doors-windows'))).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(/\d+ answers?/)
  })

  it('finds a topic by a word that is only in its other words', () => {
    render(<HelpDialog />)
    type('almirah')
    expect(screen.getByRole('button', { name: /How do I add furniture/ })).toBeInTheDocument()
  })

  it('says nothing matches, and offers a way back to all the answers', () => {
    render(<HelpDialog />)
    type('zxqvw')
    expect(screen.getByText(/Nothing matches "zxqvw"/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Show all the answers' }))
    expect(search()).toHaveValue('')
    expect(screen.getByRole('button', { name: new RegExp(`^${HELP_GROUPS[0]}`) })).toBeInTheDocument()
  })

  it('opens the Share box for me, closing Help and asking the top bar', () => {
    render(<HelpDialog />)
    type('share')
    fireEvent.click(screen.getByRole('button', { name: 'Open it for me' }))
    expect(useHelpStore.getState().open).toBe(false)
    expect(useHelpStore.getState().request).toBe('share')
  })

  it('switches to 3D for me when a topic is about 3D, and not when it is already showing', () => {
    render(<HelpDialog />)
    type('walk through the house')
    fireEvent.click(screen.getByRole('button', { name: 'Open it for me' }))
    expect(useHouseStore.getState().activeView).toBe('3d')
    act(() => useHelpStore.getState().show())
    cleanupAndRender()
    type('walk through the house')
    expect(screen.queryByRole('button', { name: 'Open it for me' })).toBeNull()
  })

  it('offers the sign-in box only to someone who is not signed in', () => {
    render(<HelpDialog />)
    type('how do I save my plan')
    expect(screen.getByRole('button', { name: 'Open it for me' })).toBeInTheDocument()
    cleanupAndRender({ user: { id: 'u' } })
    type('how do I save my plan')
    expect(screen.queryByRole('button', { name: 'Open it for me' })).toBeNull()
    expect(screen.getByText(answerOf('save'))).toBeInTheDocument() // (the answer is still there)
  })

  it('offers no action for a topic that has none', () => {
    render(<HelpDialog />)
    type('lock a room')
    expect(screen.queryByRole('button', { name: 'Open it for me' })).toBeNull()
  })

  it('shows the tour again from its own button', () => {
    render(<HelpDialog />)
    fireEvent.click(screen.getByRole('button', { name: 'Show the tour again' }))
    expect(useTourStore.getState().active).toBe(true)
    expect(useHelpStore.getState().open).toBe(false)
  })

  it('closes with Escape', () => {
    render(<HelpDialog />)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(useHelpStore.getState().open).toBe(false)
  })

  it('keeps what was typed to a short line in the note, whatever its length', () => {
    render(<HelpDialog />)
    type(`zxqvw${'x'.repeat(200)}`)
    expect(screen.getByText(/Nothing matches/).textContent.length).toBeLessThan(200)
  })
})

describe('Help from the top bar', () => {
  it('has a Help button in the folded-away menu that opens it', () => {
    useHelpStore.setState({ open: false })
    const original = window.matchMedia
    window.matchMedia = (query) => ({ matches: /max-width/.test(query), media: query, addEventListener: () => {}, removeEventListener: () => {} })
    try {
      render(<Navbar />)
      fireEvent.click(screen.getByRole('button', { name: 'More options' }))
      fireEvent.click(screen.getByRole('button', { name: 'Help' }))
      expect(useHelpStore.getState().open).toBe(true)
    } finally {
      window.matchMedia = original
    }
  })

  it('opens a box the Help dialog asked for', () => {
    useHelpStore.setState({ open: false })
    render(<Navbar />)
    act(() => useHelpStore.getState().ask('start-over'))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(useHelpStore.getState().request).toBeNull()
  })
})

// shows the dialog afresh (optionally with someone signed in)
function cleanupAndRender({ user = null } = {}) {
  document.body.innerHTML = ''
  useAuthStore.setState({ user })
  useHelpStore.setState({ open: true })
  render(<HelpDialog />)
}
