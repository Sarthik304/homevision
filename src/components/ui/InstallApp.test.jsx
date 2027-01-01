// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import InstallApp from './InstallApp'
import useInstallStore from '../../store/useInstallStore'
import useToastStore from '../../store/useToastStore'
import { getColors } from '../../theme'

const color = getColors(false)
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1'
const setAgent = (userAgent) => Object.defineProperty(navigator, 'userAgent', { value: userAgent, configurable: true })
const original = navigator.userAgent

beforeEach(() => {
  useInstallStore.setState({ event: null, installed: false })
  useToastStore.setState({ toast: null })
})
afterEach(() => {
  setAgent(original)
  delete navigator.standalone
})

describe('InstallApp', () => {
  it('shows nothing in a browser that has not offered to install', () => {
    const { container } = render(<InstallApp color={color} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('shows an Install button once the browser offers, and asks the browser when pressed', async () => {
    render(<InstallApp color={color} />)
    const offer = { prompt: vi.fn().mockResolvedValue(undefined), userChoice: Promise.resolve({ outcome: 'accepted' }), preventDefault: vi.fn() }
    act(() => window.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), offer)))
    fireEvent.click(await screen.findByRole('button', { name: 'Install the app' }))
    await vi.waitFor(() => expect(offer.prompt).toHaveBeenCalled())
    await vi.waitFor(() => expect(screen.queryByRole('button', { name: 'Install the app' })).toBeNull()) // (an offer can be used once)
  })

  it('says it was not installed, and how to do it later, when the question is turned down', async () => {
    const offer = { prompt: vi.fn().mockResolvedValue(undefined), userChoice: Promise.resolve({ outcome: 'dismissed' }) }
    useInstallStore.setState({ event: offer })
    render(<InstallApp color={color} />)
    fireEvent.click(screen.getByRole('button', { name: 'Install the app' }))
    await vi.waitFor(() => expect(useToastStore.getState().toast?.message).toMatch(/Not installed/))
  })

  it('disappears once the browser says it is installed', () => {
    useInstallStore.setState({ event: { prompt: vi.fn() } })
    const { container } = render(<InstallApp color={color} />)
    expect(container).not.toBeEmptyDOMElement()
    act(() => window.dispatchEvent(new Event('appinstalled')))
    expect(container).toBeEmptyDOMElement()
    expect(useToastStore.getState().toast?.message).toMatch(/installed/)
  })

  it('on an iPhone says Add to Home Screen in one short line', () => {
    setAgent(IPHONE)
    render(<InstallApp color={color} />)
    const button = screen.getByRole('button', { name: 'Add to Home Screen' })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('note')).toBeNull()
    fireEvent.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('note')).toHaveTextContent('Tap Share in Safari, then Add to Home Screen.')
  })

  it('shows nothing when it is already open as an app', () => {
    setAgent(IPHONE)
    navigator.standalone = true
    const { container } = render(<InstallApp color={color} />)
    expect(container).toBeEmptyDOMElement()
  })
})
