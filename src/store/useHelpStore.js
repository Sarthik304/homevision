import { create } from 'zustand'

// The Help dialog (see components/ui/HelpDialog.jsx): whether it is showing, and a way for it to ask the top bar to open one of its
// boxes (Share, Start over…), since those belong to the bar.
const useHelpStore = create((set) => ({
  open: false,
  show: () => set({ open: true }),
  hide: () => set({ open: false }),
  request: null, // null | 'share' | 'start-over' | 'open-design' | 'auth': a box the top bar is being asked to open
  ask: (name) => set({ request: name }),
  clearRequest: () => set({ request: null }),
}))

export default useHelpStore
