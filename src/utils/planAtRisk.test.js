import { describe, expect, it } from 'vitest'
import { planOnlyHere, planSizeText } from './planAtRisk'
import { INITIAL_ROOMS } from '../constants/initialLayout'

const mine = [{ id: 'a', name: 'Hall', x: 0, y: 0, width: 4, height: 3 }]
const state = (fields = {}) => ({ rooms: mine, north: null, cutHeight: null, savedRooms: null, savedNorth: null, savedCutHeight: null, sharedDesign: null, ...fields })

describe('planOnlyHere', () => {
  it('is true for a plan the account has never seen', () => {
    expect(planOnlyHere(state())).toBe(true)
  })

  it('is true for a saved design that has been changed since', () => {
    expect(planOnlyHere(state({ savedRooms: [{ ...mine[0] }] }))).toBe(true)
  })

  it('is true when only north or the 3D cut height has changed since the save', () => {
    expect(planOnlyHere(state({ savedRooms: mine, savedNorth: null, north: 90 }))).toBe(true)
    expect(planOnlyHere(state({ savedRooms: mine, savedCutHeight: null, cutHeight: 1.2 }))).toBe(true)
  })

  it('is true when only the plot or the brief has changed since the save, and false when they are as saved', () => {
    const plot = { x: 0, y: 0, width: 9, height: 12 }
    expect(planOnlyHere(state({ savedRooms: mine, plot }))).toBe(true)
    expect(planOnlyHere(state({ savedRooms: mine, brief: { adults: 2 } }))).toBe(true)
    expect(planOnlyHere(state({ savedRooms: mine, plot, savedPlot: { ...plot }, brief: { adults: 2 }, savedBrief: { adults: 2 } }))).toBe(false)
  })

  it('is false once the plan is exactly what was saved or opened', () => {
    expect(planOnlyHere(state({ savedRooms: mine }))).toBe(false)
  })

  it('is false for an empty plot, the sample home nobody has changed, and somebody else\'s shared design', () => {
    expect(planOnlyHere(state({ rooms: [] }))).toBe(false)
    expect(planOnlyHere(state({ rooms: INITIAL_ROOMS }))).toBe(false)
    expect(planOnlyHere(state({ sharedDesign: { id: 'x', name: 'Theirs' } }))).toBe(false)
  })

  it('is true for the sample home once it has been changed', () => {
    expect(planOnlyHere(state({ rooms: INITIAL_ROOMS.map((room) => ({ ...room })) }))).toBe(true)
  })
})

describe('planSizeText', () => {
  it('counts rooms, and floors only when there is more than one', () => {
    expect(planSizeText(mine)).toBe('1 room')
    expect(planSizeText([mine[0], { ...mine[0], id: 'b' }])).toBe('2 rooms')
    expect(planSizeText([mine[0], { ...mine[0], id: 'b', level: 1 }])).toBe('2 rooms on 2 floors')
  })
})
