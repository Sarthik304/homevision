// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import useTourStore, { startFirstRunTour } from './useTourStore'
import useDesignsStore from './useDesignsStore'
import { TOUR_KEY, tourSeen } from '../utils/tourFlag'

beforeEach(() => {
  localStorage.clear()
  window.history.replaceState(null, '', '/')
  useTourStore.setState({ active: false, index: 0 })
  useDesignsStore.setState({ activeDesignId: null, sharedDesign: null })
})

describe('the first-run tour', () => {
  it('opens once for a first visit, on the first step, and is marked as seen straight away', () => {
    expect(startFirstRunTour()).toBe(true)
    expect(useTourStore.getState()).toMatchObject({ active: true, index: 0 })
    expect(localStorage.getItem(TOUR_KEY)).toBe('1')
    expect(tourSeen()).toBe(true)
  })

  it('does not come back once it has been shown, even after a refresh', () => {
    startFirstRunTour()
    useTourStore.getState().close()
    expect(startFirstRunTour()).toBe(false)
    expect(useTourStore.getState().active).toBe(false)
  })

  it('stays away from someone looking at a shared link, and does not use up its one showing', () => {
    window.history.replaceState(null, '', '/?design=0b0f6d0a-0000-4000-8000-000000000000')
    expect(startFirstRunTour()).toBe(false)
    window.history.replaceState(null, '', '/#plan=1.abc')
    expect(startFirstRunTour()).toBe(false)
    expect(tourSeen()).toBe(false) // (it is still there for the day they come for their own plan)
  })

  it('stays away while someone else\'s design, or a saved design of their own, is open', () => {
    useDesignsStore.setState({ sharedDesign: { id: 'x', name: 'Theirs' } })
    expect(startFirstRunTour()).toBe(false)
    useDesignsStore.setState({ sharedDesign: null, activeDesignId: 'd1' })
    expect(startFirstRunTour()).toBe(false)
    expect(tourSeen()).toBe(false)
  })

  it('can be shown again on request from the first step, whether or not it was seen', () => {
    localStorage.setItem(TOUR_KEY, '1')
    useTourStore.getState().go(3)
    useTourStore.getState().close()
    useTourStore.getState().replay()
    expect(useTourStore.getState()).toMatchObject({ active: true, index: 0 })
  })

  it('still works when the browser will not keep the mark (the tour just may show again another time)', () => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = () => {
      throw new Error('blocked')
    }
    try {
      expect(startFirstRunTour()).toBe(true)
    } finally {
      Storage.prototype.setItem = original
    }
  })
})
