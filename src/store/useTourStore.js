import { create } from 'zustand'
import useDesignsStore from './useDesignsStore'
import { markTourSeen, tourSeen } from '../utils/tourFlag'
import { packedPlanIn } from '../utils/planLink'

// The first-run tour: whether it is showing and which step it is on (see components/ui/Tour.jsx for the screen).
const useTourStore = create((set) => ({
  active: false,
  index: 0,
  go: (index) => set({ index }),
  // "Show the tour again", from the menu or the tips: from the first step, whether or not it has been seen
  replay: () => set({ active: true, index: 0 }),
  close: () => set({ active: false }),
}))

// Called when someone has chosen where to begin on the start screen. The tour opens only for a first visit that is about their own
// plan: never one that has been shown before, never for someone looking at a shared link (a design or a plan carried in the address),
// and never while a saved design is open. It is marked as seen the moment it opens, so a refresh does not bring it back.
// -> whether it opened
export function startFirstRunTour() {
  if (tourSeen()) return false
  const designs = useDesignsStore.getState()
  const sharedLink = new URLSearchParams(window.location.search).has('design') || Boolean(packedPlanIn(window.location.hash))
  if (sharedLink || designs.sharedDesign || designs.activeDesignId) return false
  markTourSeen()
  useTourStore.setState({ active: true, index: 0 })
  return true
}

export default useTourStore
