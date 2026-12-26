import { beforeEach, describe, expect, it } from 'vitest'
import usePlanPromptStore, { planIsAtRisk } from './usePlanPromptStore'
import useHouseStore from './useHouseStore'
import useDesignsStore from './useDesignsStore'
import { INITIAL_ROOMS } from '../constants/initialLayout'

const mine = [{ id: 'a', name: 'Hall', x: 0, y: 0, width: 4, height: 3 }]

beforeEach(() => {
  usePlanPromptStore.setState({ intent: null })
  useHouseStore.setState({ rooms: mine, north: null, cutHeight: null })
  useDesignsStore.setState({ savedRooms: null, savedNorth: null, savedCutHeight: null, sharedDesign: null })
})

describe('the plan prompt store', () => {
  it('hands an intent over once, so two renders cannot both act on it', () => {
    usePlanPromptStore.getState().ask('ask')
    expect(usePlanPromptStore.getState().take()).toBe('ask')
    expect(usePlanPromptStore.getState().take()).toBeNull()
  })

  it('keeps a save someone asked for, even if a plain sign-in follows', () => {
    usePlanPromptStore.getState().ask('save')
    usePlanPromptStore.getState().ask('ask')
    expect(usePlanPromptStore.getState().take()).toBe('save')
  })
})

describe('planIsAtRisk', () => {
  it('reads the plan on screen and what the account has', () => {
    expect(planIsAtRisk()).toBe(true)
    useDesignsStore.setState({ savedRooms: mine })
    expect(planIsAtRisk()).toBe(false)
  })

  it('does not count the untouched sample home', () => {
    useHouseStore.setState({ rooms: INITIAL_ROOMS })
    expect(planIsAtRisk()).toBe(false)
  })
})
