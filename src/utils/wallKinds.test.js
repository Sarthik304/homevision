import { describe, expect, it } from 'vitest'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { buildTemplate } from '../constants/templates'
import { buildWallPlan } from './wallPlan'
import { ENCLOSED, indoorsOf, innerStretches } from './wallKinds'
import { withPlanThickness } from './wallThickness'

const room = (id, x, y, width, height, extra = {}) => ({
  id, name: `R${id}`, x, y, width, height, shape: 'rect', rotation: 0,
  walls: { top: true, bottom: true, left: true, right: true }, doors: [], windows: [], pictures: [], interiorWalls: [], furniture: [], ...extra,
})
const NO_WALLS = { top: false, bottom: false, left: false, right: false }

// the right-hand wall of a room, as the planner asks for it
const rightWall = (r) => ({ a: { x: r.x + r.width, y: r.y }, b: { x: r.x + r.width, y: r.y + r.height }, inward: { x: -1, y: 0 } })
const inner = (r, rooms) => innerStretches(r, rooms, rightWall(r), indoorsOf(rooms))

describe('which stretches of a wall have another room beside them', () => {
  it('is the stretch where a neighbour stands flush against it', () => {
    const a = room(1, 0, 0, 5, 4)
    expect(inner(a, [a, room(2, 5, 1, 4, 6)])).toEqual([[1, 4]])
    expect(inner(a, [a, room(2, 5, 0, 4, 4)])).toEqual([[0, 4]])
  })

  it('is nothing where the next room is not touching, or is on another floor', () => {
    const a = room(1, 0, 0, 5, 4)
    expect(inner(a, [a, room(2, 5.5, 0, 4, 4)])).toEqual([])
    expect(inner(a, [a, room(2, 5, 0, 4, 4, { level: 1 })])).toEqual([])
    expect(inner(a, [a])).toEqual([])
  })

  it('joins neighbours that touch, in order', () => {
    const a = room(1, 0, 0, 5, 6)
    expect(inner(a, [a, room(3, 5, 3, 4, 3), room(2, 5, 0, 4, 3)])).toEqual([[0, 6]])
  })

  it('counts a neighbour with walls even where its own wall on that side is switched off', () => {
    const a = room(1, 0, 0, 5, 4)
    expect(inner(a, [a, room(2, 5, 0, 4, 4, { walls: { top: true, bottom: true, left: false, right: true } })])).toEqual([[0, 4]])
  })

  it('counts an open area that rooms surround (a passage), but not one that is open to outdoors (a deck)', () => {
    const a = room(1, 0, 0, 5, 4)
    const passage = room(2, 5, 0, 2, 4, { walls: NO_WALLS })
    const around = [a, passage, room(3, 7, 0, 3, 4), room(4, 5, -2, 2, 2), room(5, 5, 4, 2, 2)]
    expect(inner(a, around)).toEqual([[0, 4]])
    const deck = room(2, 5, 0, 2, 4, { walls: NO_WALLS })
    expect(inner(a, [a, deck])).toEqual([]) // (nothing else beside it: it is open to outdoors)
    expect(inner(a, [a, deck, room(3, 7, 0, 3, 4)])).toEqual([]) // (a room beside one side of four is not enough)
    expect(ENCLOSED).toBeGreaterThan(0.5)
  })
})

describe('the sample home with its inner walls set apart from its outer ones', () => {
  const thin = withPlanThickness(INITIAL_ROOMS, { inner: 0.115 })
  const plan = buildWallPlan(thin)
  const wall = (name, key) => plan.get(thin.find((r) => r.name === name).id).find((d) => d.key === key)
  // (half of the wall's thickness where it is thickest)
  const half = (name, key) => wall(name, key).pictureDepth

  it('keeps the walls that face outdoors, or the open deck, as thick as ever', () => {
    expect(half('Bedroom 1', 'top')).toBe(0.115)
    expect(half('Bedroom 2', 'right')).toBe(0.115)
    expect(half('Living Room', 'bottom')).toBe(0.115)
    expect(half('Living Room', 'left')).toBe(0.115) // the deck is outdoors
  })

  it('makes the walls between rooms, and those beside an open passage or an open kitchen, thin', () => {
    expect(half('Wash', 'bottom')).toBe(0.0575)
    expect(half('Toilet 1', 'right')).toBe(0.0575)
    expect(half('Bedroom 3', 'left')).toBe(0.0575) // (beside the passage)
    expect(half('Bedroom 3', 'top')).toBe(0.0575)
    expect(half('Bedroom 2', 'left')).toBe(0.0575) // (beside the kitchen)
  })
})

describe('plans nobody set the walls of', () => {
  it('have no stretches told apart, however the rooms sit', () => {
    ;[INITIAL_ROOMS, buildTemplate('2bhk'), buildTemplate('4bhk')].forEach((rooms) =>
      buildWallPlan(rooms).forEach((defs) => defs.forEach((def) => expect(def.halves).toBeUndefined()))
    )
  })
})
