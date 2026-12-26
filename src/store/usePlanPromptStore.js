import { create } from 'zustand'
import useHouseStore from './useHouseStore'
import useDesignsStore from './useDesignsStore'
import { planOnlyHere } from '../utils/planAtRisk'

// Someone has just come in (signed in, signed up, or arrived from the email that confirms an account) and may have a plan on
// screen that only this browser holds. This says what to do about it once the account is ready (see KeepPlanPrompt):
//   'save' — they came in through Save or Share, so the plan is saved straight away
//   'ask'  — they only signed in, so they are asked first: keep this plan and save it, or open a saved design
const usePlanPromptStore = create((set, get) => ({
  intent: null, // null | 'save' | 'ask'
  ask: (intent = 'ask') => set((state) => ({ intent: state.intent === 'save' ? 'save' : intent })), // (a save someone asked for is not turned into a question)
  // hands the intent over once (null when there is none), so two renders of the same screen cannot both act on it
  take: () => {
    const { intent } = get()
    if (intent) set({ intent: null })
    return intent
  },
}))

// whether the plan on screen is one that only this browser has (see utils/planAtRisk.js)
export function planIsAtRisk() {
  const { rooms, north, cutHeight, plot, brief } = useHouseStore.getState()
  const { savedRooms, savedNorth, savedCutHeight, savedPlot, savedBrief, sharedDesign } = useDesignsStore.getState()
  return planOnlyHere({ rooms, north, cutHeight, plot, brief, savedRooms, savedNorth, savedCutHeight, savedPlot, savedBrief, sharedDesign })
}

export default usePlanPromptStore
