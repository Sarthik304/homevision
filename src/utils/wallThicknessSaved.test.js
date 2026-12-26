// @vitest-environment jsdom
// The thickness of the walls travels with the rooms: a saved design, a link, a file and the copy kept in this browser all keep it,
// and a plan from before there was such a setting loads with the walls it always had.
import { describe, expect, it } from 'vitest'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { buildTemplate } from '../constants/templates'
import { sanitizeRooms } from './sanitizeRooms'
import { planFileText, readPlanFile } from './planFile'
import { makePlanLink, packedPlanIn, unpackPlan } from './planLink'
import { fromStoredPlan, toStoredPlan } from './storedPlan'
import { readAutosave, writeAutosave } from './autosave'
import { outerThickness, planThickness, sharedThickness, withPlanThickness } from './wallThickness'

const thick = withPlanThickness(INITIAL_ROOMS, { outer: 0.3048, inner: 0.1143 })
const NOW = new Date('2026-12-26T10:00:00Z')

describe('rooms from outside (a file, a link, a database row)', () => {
  it('keep the thickness they have, and the sample home and every ready-made home come through untouched', () => {
    expect(planThickness(sanitizeRooms(thick))).toEqual({ outer: 0.3048, inner: 0.1143 })
    expect(sanitizeRooms(INITIAL_ROOMS)).toEqual(INITIAL_ROOMS)
    ;['1bhk', '2bhk', '3bhk', '4bhk'].forEach((key) => {
      const rooms = buildTemplate(key)
      sanitizeRooms(rooms).forEach((room) => {
        expect(room.wallThickness).toBeUndefined()
        expect(room.innerWallThickness).toBeUndefined()
      })
    })
  })

  it('lose a thickness that is not a number, and keep an absurd one to what a wall can be', () => {
    const [bad, huge, tiny] = sanitizeRooms([
      { ...INITIAL_ROOMS[0], wallThickness: 'thick', innerWallThickness: null },
      { ...INITIAL_ROOMS[0], wallThickness: 1e9, innerWallThickness: Infinity },
      { ...INITIAL_ROOMS[0], wallThickness: -3, innerWallThickness: 0 },
    ])
    expect(bad).not.toHaveProperty('wallThickness')
    expect(bad).not.toHaveProperty('innerWallThickness')
    expect(outerThickness(bad)).toBe(0.23)
    expect(sharedThickness(bad)).toBe(0.23)
    expect(huge.wallThickness).toBe(1)
    expect(huge).not.toHaveProperty('innerWallThickness')
    expect(tiny.wallThickness).toBe(0.02)
    expect(tiny.innerWallThickness).toBe(0.02)
  })
})

describe('a saved design', () => {
  it('keeps the thickness in its rooms (the same column as ever), and a plan that never set it is still just the list of rooms', () => {
    expect(toStoredPlan(INITIAL_ROOMS, null, null)).toBe(INITIAL_ROOMS)
    expect(planThickness(fromStoredPlan(toStoredPlan(thick, null, null)).rooms)).toEqual({ outer: 0.3048, inner: 0.1143 })
    expect(planThickness(fromStoredPlan(toStoredPlan(thick, 40, 1.2)).rooms)).toEqual({ outer: 0.3048, inner: 0.1143 })
  })
})

describe('a plan file', () => {
  it('keeps the thickness, and says in plain words what it means', () => {
    const text = planFileText({ name: 'Walls', rooms: thick, unit: 'ft' }, NOW)
    expect(planThickness(readPlanFile(text).rooms)).toEqual({ outer: 0.3048, inner: 0.1143 })
    expect(JSON.parse(text).scale).toMatch(/wallThickness/)
    expect(JSON.parse(text).scale).toMatch(/innerWallThickness/)
  })

  it('opens a file from before as the walls it always had', () => {
    const text = planFileText({ name: 'Old', rooms: INITIAL_ROOMS, unit: 'ft' }, NOW)
    expect(planThickness(readPlanFile(text).rooms)).toEqual({ outer: 0.23, inner: 0.23 })
    expect(JSON.parse(text).rooms.some((r) => 'wallThickness' in r || 'innerWallThickness' in r)).toBe(false)
  })
})

describe('a link', () => {
  it('keeps the thickness through the link and back', async () => {
    const { url } = await makePlanLink({ name: 'Walls', rooms: thick }, 'https://homevision.example/')
    expect(planThickness((await unpackPlan(packedPlanIn(url))).rooms)).toEqual({ outer: 0.3048, inner: 0.1143 })
  })
})

describe('the copy kept in this browser', () => {
  it('keeps the thickness across a refresh', () => {
    writeAutosave({ rooms: thick, unit: 'ft', darkMode: false, lightTone: 'neutral', roomLabels: true, dimensionLines: false, north: null, cutHeight: null })
    expect(planThickness(readAutosave().rooms)).toEqual({ outer: 0.3048, inner: 0.1143 })
  })
})
