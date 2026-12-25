import { create } from 'zustand'

// One short message at a time, to say what just happened ("Started over with the sample home"). `id` changes with every
// message, so the same words said twice still show twice (and the timer on screen starts again).
const useToastStore = create((set) => ({
  toast: null, // { id, message } | null
  show: (message) => set((state) => ({ toast: { id: (state.toast?.id ?? 0) + 1, message } })),
  clear: () => set({ toast: null }),
}))

export default useToastStore
