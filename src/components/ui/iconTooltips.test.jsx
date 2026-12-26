// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import Modal from './Modal'
import Navbar from './Navbar'
import Toasts from './Toasts'
import SharedDesignBanner from './SharedDesignBanner'
import StairsSection from './StairsSection'
import { PopupHeader } from './PopupParts'
import { RemoveItemButton } from './OpeningRows'
import useHouseStore from '../../store/useHouseStore'
import useAuthStore from '../../store/useAuthStore'
import useDesignsStore from '../../store/useDesignsStore'
import useToastStore from '../../store/useToastStore'
import { getColors } from '../../theme'

vi.mock('../../lib/supabaseClient', () => ({ supabase: { auth: {} } }))

// The small buttons that are only a symbol (×, ⋯, ⚙) say what they do in words on hover, as well as to a screen reader.
// The title matches the accessible name each already had.
const color = getColors(false)

describe('icon-only buttons have a tooltip', () => {
  beforeEach(() => {
    useHouseStore.setState({ darkMode: false })
    useAuthStore.setState({ user: null, initializing: false })
  })

  it('the × of a dialog', () => {
    render(<Modal title="A dialog" onClose={() => {}} color={color}><div>content</div></Modal>)
    expect(screen.getByRole('button', { name: 'Close' })).toHaveAttribute('title', 'Close')
  })

  it('the × of a small popup', () => {
    render(<PopupHeader title="Sofa" onClose={() => {}} color={color} />)
    expect(screen.getByRole('button', { name: 'Close' })).toHaveAttribute('title', 'Close')
  })

  it('the × that takes a door, window or piece away says which', () => {
    render(<RemoveItemButton label="Remove doorway" onClick={() => {}} color={color} />)
    expect(screen.getByRole('button', { name: 'Remove doorway' })).toHaveAttribute('title', 'Remove doorway')
  })

  it('the × of a message at the bottom of the screen', () => {
    vi.useFakeTimers()
    try {
      render(<Toasts />)
      act(() => useToastStore.getState().show('Saved'))
      expect(screen.getByRole('button', { name: 'Dismiss' })).toHaveAttribute('title', 'Dismiss')
    } finally {
      vi.useRealTimers()
    }
  })

  it('the × of the banner on a shared plan', () => {
    useDesignsStore.setState({ sharedDesign: { id: 'shared-1', name: 'Jane' }, sharedDesignError: null, savingDesign: false })
    render(<SharedDesignBanner />)
    expect(screen.getByRole('button', { name: 'Dismiss' })).toHaveAttribute('title', 'Dismiss')
    useDesignsStore.setState({ sharedDesign: null })
  })

  it('the × that removes a staircase', () => {
    const room = { stairs: [{ id: 's1', x: 1, y: 1, width: 1, length: 3, direction: 'n' }] }
    render(<StairsSection room={room} onAdd={() => {}} onUpdate={() => {}} onRemove={() => {}} hasFloorAbove={false} color={color} unit="m" sectionHeader={{}} fieldLabel={{}} inputStyle={{}} secondaryButton={{}} />)
    expect(screen.getByRole('button', { name: 'Remove stairs' })).toHaveAttribute('title', 'Remove stairs')
  })

  describe('the ⋯ menu button of a narrow screen', () => {
    const originalMatchMedia = window.matchMedia
    afterEach(() => { window.matchMedia = originalMatchMedia })

    it('is called More options', () => {
      window.matchMedia = (query) => ({ matches: query === '(max-width: 760px), (pointer: coarse) and (max-height: 500px)', media: query, addEventListener: () => {}, removeEventListener: () => {} })
      render(<Navbar />)
      expect(screen.getByRole('button', { name: 'More options' })).toHaveAttribute('title', 'More options')
    })
  })
})
