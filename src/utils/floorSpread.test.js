import { describe, expect, it } from 'vitest'
import { SLAB_THICKNESS, STOREY_HEIGHT } from '../constants/levels'
import { MAX_SPREAD, SPREAD_STEP, effectiveSpread, floorShown, liftOf, shownCount, spreadHeight, spreadWords } from './floorSpread'

describe('which floors are shown', () => {
  it('is every floor up to the top one on show', () => {
    expect([0, 1, 2].map((level) => floorShown(level, { shownTop: 1, only: false }))).toEqual([true, true, false])
  })

  it('is just that floor when only it is wanted', () => {
    expect([0, 1, 2].map((level) => floorShown(level, { shownTop: 1, only: true }))).toEqual([false, true, false])
    expect([0, 1, 2].map((level) => floorShown(level, { shownTop: 0, only: true }))).toEqual([true, false, false])
  })

  it('counts them', () => {
    expect(shownCount(3, { shownTop: 2, only: false })).toBe(3)
    expect(shownCount(3, { shownTop: 1, only: false })).toBe(2)
    expect(shownCount(3, { shownTop: 2, only: true })).toBe(1)
    expect(shownCount(1, { shownTop: 0, only: false })).toBe(1)
  })
})

describe('spreading the floors apart', () => {
  it('needs two floors on show; with one there is nothing to spread', () => {
    expect(effectiveSpread(2, 2)).toBe(2)
    expect(effectiveSpread(2, 1)).toBe(0)
    expect(effectiveSpread(0, 3)).toBe(0)
  })

  it('lifts each floor by a gap for every floor under it, and not the ground floor at all', () => {
    expect([0, 1, 2, 3].map((level) => liftOf(level, 1.5))).toEqual([0, 1.5, 3, 4.5])
  })

  it('makes the house taller by the gaps between its floors', () => {
    expect(spreadHeight(1, 0)).toBeCloseTo(STOREY_HEIGHT - SLAB_THICKNESS, 9)
    expect(spreadHeight(2, 0)).toBeCloseTo(2 * STOREY_HEIGHT - SLAB_THICKNESS, 9)
    expect(spreadHeight(3, 2)).toBeCloseTo(3 * STOREY_HEIGHT - SLAB_THICKNESS + 4, 9)
  })

  it('has a slider range that starts at together and moves in steps of a quarter metre', () => {
    expect(MAX_SPREAD).toBeGreaterThan(1)
    expect(SPREAD_STEP).toBe(0.25)
    expect(MAX_SPREAD % SPREAD_STEP).toBe(0)
  })

  it('says it in plain words', () => {
    expect(spreadWords(0, '0ft')).toBe('Together')
    expect(spreadWords(2, '6.56ft')).toBe('6.56ft apart')
  })
})
