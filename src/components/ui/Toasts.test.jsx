// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import Toasts from './Toasts'
import useToastStore from '../../store/useToastStore'

beforeEach(() => {
  vi.useFakeTimers()
  useToastStore.setState({ toast: null })
})
afterEach(() => vi.useRealTimers())

describe('Toasts', () => {
  it('shows nothing until there is something to say, then the message, politely announced', () => {
    render(<Toasts />)
    expect(screen.queryByText('Started over with the sample home')).not.toBeInTheDocument()
    act(() => useToastStore.getState().show('Started over with the sample home'))
    expect(screen.getByRole('status')).toHaveTextContent('Started over with the sample home')
    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite')
  })

  it('goes away by itself after a few seconds, or when dismissed', () => {
    render(<Toasts />)
    act(() => useToastStore.getState().show('One'))
    act(() => vi.advanceTimersByTime(4900))
    expect(screen.getByText('One')).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(200))
    expect(screen.queryByText('One')).not.toBeInTheDocument()
    act(() => useToastStore.getState().show('Two'))
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(screen.queryByText('Two')).not.toBeInTheDocument()
  })

  it('starts the clock again for a new message, even the same words', () => {
    render(<Toasts />)
    act(() => useToastStore.getState().show('Again'))
    act(() => vi.advanceTimersByTime(4000))
    act(() => useToastStore.getState().show('Again'))
    act(() => vi.advanceTimersByTime(4000))
    expect(screen.getByText('Again')).toBeInTheDocument() // (eight seconds after the first, but four after the second)
    act(() => vi.advanceTimersByTime(1100))
    expect(screen.queryByText('Again')).not.toBeInTheDocument()
  })
})
