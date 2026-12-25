// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import ShareSheet from './ShareSheet'
import useAuthStore from '../../store/useAuthStore'
import useDesignsStore from '../../store/useDesignsStore'
import { getColors } from '../../theme'

const color = getColors(false)
const USER = { id: 'user-1', email: 'a@b.com' }
const setDesignPublic = vi.fn()
const PUBLIC = { id: 'd1', name: 'My flat', updated_at: '2026-01-01T00:00:00Z', is_public: true }
const PRIVATE = { ...PUBLIC, is_public: false }

beforeEach(() => {
  setDesignPublic.mockReset().mockResolvedValue(true)
  useAuthStore.setState({ user: USER })
  useDesignsStore.setState({ designs: [PUBLIC], designsError: null, setDesignPublic })
  Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } })
})
afterEach(() => {
  delete navigator.share
})

const open = () => render(<ShareSheet designId="d1" onClose={() => {}} color={color} />)

describe('ShareSheet for a shared design', () => {
  it('shows the link, which is the design\'s share link', () => {
    open()
    expect(screen.getByLabelText('Share link')).toHaveValue(`${window.location.origin}${window.location.pathname}?design=d1`)
  })

  it('copies the link and confirms with "Link copied"', async () => {
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }))
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(expect.stringContaining('?design=d1'))
    expect(await screen.findByText('Link copied')).toBeInTheDocument()
  })

  it('says so, and leaves the link selected, when it cannot copy', async () => {
    navigator.clipboard.writeText.mockRejectedValue(new Error('denied'))
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }))
    expect(await screen.findByText(/Couldn't copy by itself/)).toBeInTheDocument()
    expect(screen.queryByText('Link copied')).not.toBeInTheDocument()
  })

  it('opens WhatsApp with the message and link already written', () => {
    open()
    const href = screen.getByRole('link', { name: 'WhatsApp' }).getAttribute('href')
    const text = new URL(href).searchParams.get('text')
    expect(href.startsWith('https://wa.me/?text=')).toBe(true)
    expect(text).toContain('"My flat"')
    expect(text).toContain('?design=d1')
    expect(screen.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('opens the mail app with the design name as the subject', () => {
    open()
    const href = screen.getByRole('link', { name: 'Email' }).getAttribute('href')
    expect(href.startsWith('mailto:?')).toBe(true)
    expect(new URLSearchParams(href.slice(8)).get('subject')).toBe('My flat — my home plan')
  })

  it('offers the phone\'s own share menu only where there is one, and passes it the name, message and link', async () => {
    open()
    expect(screen.queryByRole('button', { name: 'More…' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open link' })).toBeInTheDocument()

    navigator.share = vi.fn().mockResolvedValue(undefined)
    render(<ShareSheet designId="d1" onClose={() => {}} color={color} />)
    fireEvent.click(screen.getByRole('button', { name: 'More…' }))

    await waitFor(() => expect(navigator.share).toHaveBeenCalledWith({ title: 'My flat', text: expect.stringContaining('My flat'), url: expect.stringContaining('?design=d1') }))
  })

  it('does not call it a failure when the share menu is closed without choosing', async () => {
    navigator.share = vi.fn().mockRejectedValue(Object.assign(new Error('closed'), { name: 'AbortError' }))
    open()
    fireEvent.click(screen.getByRole('button', { name: 'More…' }))
    await waitFor(() => expect(navigator.share).toHaveBeenCalled())
    expect(screen.queryByText(/Couldn't open the share menu/)).not.toBeInTheDocument()
  })

  it('turns sharing off from "Stop sharing"', async () => {
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Stop sharing' }))
    expect(setDesignPublic).toHaveBeenCalledWith('user-1', 'd1', false)
  })

  it('gives the buttons room for a thumb (44 px tall)', () => {
    open()
    ;['Copy link', 'WhatsApp', 'Email'].forEach((name) => {
      const el = screen.getByRole(name === 'Copy link' ? 'button' : 'link', { name })
      expect(el.style.minHeight).toBe('44px')
    })
  })
})

describe('ShareSheet for a design that is not shared yet', () => {
  beforeEach(() => useDesignsStore.setState({ designs: [PRIVATE] }))

  it('says so and shows no link until sharing is turned on', () => {
    open()
    expect(screen.getByText("This design isn't shared yet.")).toBeInTheDocument()
    expect(screen.queryByLabelText('Share link')).not.toBeInTheDocument()
  })

  it('turns sharing on only when asked', () => {
    open()
    expect(setDesignPublic).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Turn on sharing and get the link' }))
    expect(setDesignPublic).toHaveBeenCalledWith('user-1', 'd1', true)
  })

  it('shows what went wrong if that did not work', () => {
    useDesignsStore.setState({ designsError: 'permission denied' })
    open()
    expect(screen.getByText('permission denied')).toBeInTheDocument()
  })
})

describe('ShareSheet for a design that is gone', () => {
  it('shows nothing', () => {
    useDesignsStore.setState({ designs: [] })
    const { container } = open()
    expect(container).toBeEmptyDOMElement()
  })
})
