import { create } from 'zustand'

// Whether the plan could be kept in this browser the last time that was tried (see installAutosave.js): false when the browser
// refused (private window, site data switched off, storage full). It starts true: nothing has failed yet.
// `record(ok)` is told after each try, and says -> true the first time a try fails, so the person is warned once.
const useAutosaveStatus = create((set, get) => ({
  kept: true,
  warned: false,
  record: (ok) => {
    const warn = !ok && !get().warned
    set({ kept: ok, warned: get().warned || warn })
    return warn
  },
}))

export default useAutosaveStatus
