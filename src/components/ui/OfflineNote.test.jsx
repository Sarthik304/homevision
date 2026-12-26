// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import OfflineNote from './OfflineNote'
import useDesignsStore from '../../store/useDesignsStore'
import useToastStore from '../../store/useToastStore'

const setOnline = (online) => {
  Object.defineProperty(navigator, 'onLine', { value: online, configurable: true })
  act(() => window.dispatchEvent(new Event(online ? 'online' : 'offline')))
}

beforeEach(() => {
  useDesignsStore.setState({ sharedDesign: null })
  useToastStore.setState({ toast: null })
  Object.defineProperty(navigator, 'onLine', { value: true, configurable: true })
})
afterEach(() => {
  delete navigator.onLine
})

describe('OfflineNote', () => {
  it('shows nothing while there is a connection', () => {
    const { container } = render(<OfflineNote />)
    expect(container).toBeEmptyDOMElement()
  })

  it('says the plan is kept on this device when the connection goes, and what has to wait', () => {
    render(<OfflineNote />)
    setOnline(false)
    const note = screen.getByRole('status')
    expect(note).toHaveTextContent('Offline.')
    expect(note).toHaveTextContent('Your plan is kept on this device')
    expect(note).toHaveTextContent('Saving to your account')
  })

  it('does not claim a plan someone sent is kept on this device', () => {
    useDesignsStore.setState({ sharedDesign: { id: null, name: 'Flat' } })
    render(<OfflineNote />)
    setOnline(false)
    expect(screen.getByRole('status')).not.toHaveTextContent('kept on this device')
    expect(screen.getByRole('status')).toHaveTextContent('look around this plan')
  })

  it('takes the note away and says so when the connection comes back', () => {
    const { container } = render(<OfflineNote />)
    setOnline(false)
    setOnline(true)
    expect(container).toBeEmptyDOMElement()
    expect(useToastStore.getState().toast?.message).toBe("You're back online.")
  })
})
