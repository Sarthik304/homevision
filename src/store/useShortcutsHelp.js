import { create } from 'zustand'

// whether the keyboard shortcuts panel is showing (opened by the ? key or the keyboard button over the plan)
const useShortcutsHelp = create((set) => ({
  open: false,
  show: () => set({ open: true }),
  hide: () => set({ open: false }),
  toggle: () => set((state) => ({ open: !state.open })),
}))

export default useShortcutsHelp
