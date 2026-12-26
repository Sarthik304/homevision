import { describe, expect, it } from 'vitest'
import { inRoomDirections, nudgeSteps, nudgeValue, planNudge, stepWords } from './nudge'

const room = (fields) => ({ id: 1, name: 'Living Room', x: 1, y: 2, width: 4, height: 3, furniture: [], ...fields })
const state = (rooms, selection = {}) => ({ rooms, selectedRoomId: null, selectedRoomIds: [], selectedFurnitureId: null, ...selection })

describe('how far one arrow press goes', () => {
  it('is an inch, or six with Shift, on a plan in feet, inches or yards', () => {
    ;['ft', 'in', 'yd'].forEach((unit) => expect(nudgeSteps(unit)).toEqual({ small: 0.0254, big: 0.1524, grid: null }))
  })

  it('is a centimetre, or ten with Shift, on a plan in metres', () => {
    expect(nudgeSteps('m')).toEqual({ small: 0.01, big: 0.1, grid: null })
  })

  it('is one grid step, or five with Shift, while the grid is on', () => {
    expect(nudgeSteps('ft', 0.0762)).toEqual({ small: 0.0762, big: 0.381, grid: 0.0762 })
    expect(nudgeSteps('m', 0.05)).toEqual({ small: 0.05, big: 0.25, grid: 0.05 })
  })
})

describe('nudgeValue', () => {
  it('moves a step along, and cleans up the floating point dust', () => {
    expect(nudgeValue(0.3, 1, { step: 0.1 })).toBe(0.4)
    expect(nudgeValue(0.3, -1, { step: 0.1 })).toBe(0.2)
    expect(nudgeValue(1, 1, { step: 0.0254 })).toBe(1.0254)
  })

  it('puts a room on the next line of the grid in that direction when the grid is on', () => {
    const grid = 0.05
    expect(nudgeValue(1.02, 1, { step: grid, grid })).toBe(1.05)
    expect(nudgeValue(1.02, -1, { step: grid, grid })).toBe(1)
    expect(nudgeValue(1.05, 1, { step: grid, grid })).toBe(1.1) // on a line already: a whole step
    expect(nudgeValue(1.05, -1, { step: grid, grid })).toBe(1)
  })

  it('goes five lines with Shift, the first of them the next line', () => {
    const grid = 0.05
    expect(nudgeValue(1.02, 1, { step: grid * 5, grid })).toBe(1.25)
    expect(nudgeValue(1.05, -1, { step: grid * 5, grid })).toBe(0.8)
  })

  it('does nothing without a direction', () => {
    expect(nudgeValue(1.234, 0, { step: 0.1 })).toBe(1.234)
  })
})

describe('inRoomDirections', () => {
  it('leaves a room that is not turned alone', () => {
    expect(inRoomDirections([1, 0], 0)).toEqual([1, 0])
  })

  it('turns the push back by the room’s own turn, so right on the screen stays right', () => {
    expect(inRoomDirections([1, 0], 90)).toEqual([0, -1])
    expect(inRoomDirections([1, 0], 180)).toEqual([-1, 0])
    expect(inRoomDirections([0, 1], 270)).toEqual([-1, 0])
    expect(inRoomDirections([1, 0], 45)[0]).toBeCloseTo(Math.SQRT1_2)
  })
})

describe('planNudge', () => {
  it('does nothing for a key that is not an arrow, or with nothing selected', () => {
    expect(planNudge(state([room()], { selectedRoomIds: [1] }), 'a')).toBeNull()
    expect(planNudge(state([room()]), 'ArrowLeft')).toBeNull()
  })

  it('moves the selected room by an inch, or by six with Shift', () => {
    const selected = state([room()], { selectedRoomId: 1, selectedRoomIds: [1] })
    expect(planNudge(selected, 'ArrowRight', { unit: 'ft' })).toEqual({ kind: 'rooms', moves: [{ id: 1, x: 1.0254, y: 2 }], same: false })
    expect(planNudge(selected, 'ArrowUp', { unit: 'ft', shift: true })).toEqual({ kind: 'rooms', moves: [{ id: 1, x: 1, y: 1.8476 }], same: false })
  })

  it('moves a room a centimetre on a plan in metres', () => {
    const selected = state([room()], { selectedRoomIds: [1] })
    expect(planNudge(selected, 'ArrowDown', { unit: 'm' }).moves).toEqual([{ id: 1, x: 1, y: 2.01 }])
  })

  it('lands on the grid line when the grid is on', () => {
    const selected = state([room({ x: 1.02, y: 2.02 })], { selectedRoomIds: [1] })
    expect(planNudge(selected, 'ArrowRight', { unit: 'm', gridMetres: 0.05 }).moves).toEqual([{ id: 1, x: 1.05, y: 2.02 }])
  })

  it('moves a group together, keeping the rooms where they are around each other', () => {
    const rooms = [room({ id: 1, x: 1.02, y: 0 }), room({ id: 2, name: 'Bedroom', x: 5.5, y: 0 })]
    const moves = planNudge(state(rooms, { selectedRoomIds: [1, 2] }), 'ArrowRight', { unit: 'm', gridMetres: 0.05 }).moves
    expect(moves).toEqual([{ id: 1, x: 1.05, y: 0 }, { id: 2, x: 5.53, y: 0 }])
  })

  it('says why, and moves nothing, when a room is locked or a locked room is in the group', () => {
    const rooms = [room({ id: 1, locked: true }), room({ id: 2, name: 'Bedroom', x: 5.5 })]
    expect(planNudge(state(rooms, { selectedRoomIds: [1] }), 'ArrowLeft')).toEqual({ locked: '“Living Room” is locked — unlock it to move it.' })
    expect(planNudge(state(rooms, { selectedRoomIds: [1, 2] }), 'ArrowLeft')).toEqual({ locked: '“Living Room” is locked, so the group can’t be moved — unlock it first.' })
  })

  it('moves a selected piece of furniture instead of its room, and a locked room’s furniture can still be moved', () => {
    const sofa = { id: 's1', type: 'sofa', label: 'Sofa', x: 1, y: 1, width: 2, depth: 1, height: 0.8 }
    const rooms = [room({ locked: true, furniture: [sofa] })]
    const plan = planNudge(state(rooms, { selectedRoomIds: [1], selectedFurnitureId: 's1' }), 'ArrowRight', { unit: 'm', shift: true })
    expect(plan).toEqual({ kind: 'furniture', roomId: 1, furnitureId: 's1', x: 1.1, y: 1, same: false })
  })

  it('says nothing would move for a piece of furniture already at the wall it is pushed towards', () => {
    const sofa = { id: 's1', type: 'sofa', label: 'Sofa', x: 0, y: 1, width: 2, depth: 1, height: 0.8 }
    const selected = state([room({ furniture: [sofa] })], { selectedFurnitureId: 's1' })
    expect(planNudge(selected, 'ArrowLeft', { unit: 'm' }).same).toBe(true)
    expect(planNudge(selected, 'ArrowRight', { unit: 'm' }).same).toBe(false)
  })

  it('keeps furniture inside its room', () => {
    const sofa = { id: 's1', type: 'sofa', label: 'Sofa', x: 1.99, y: 0.005, width: 2, depth: 1, height: 0.8 }
    const rooms = [room({ furniture: [sofa] })]
    const selected = state(rooms, { selectedFurnitureId: 's1' })
    expect(planNudge(selected, 'ArrowRight', { unit: 'm', shift: true }).x).toBe(2) // (the room is 4 wide, the sofa 2)
    expect(planNudge(selected, 'ArrowUp', { unit: 'm', shift: true }).y).toBe(0)
  })

  it('moves furniture the way the arrow points on the screen, even in a room that is turned', () => {
    const sofa = { id: 's1', type: 'sofa', label: 'Sofa', x: 1, y: 1, width: 1, depth: 1, height: 0.8 }
    const turned = [room({ rotation: 90, furniture: [sofa] })]
    const plan = planNudge(state(turned, { selectedFurnitureId: 's1' }), 'ArrowRight', { unit: 'm', shift: true })
    expect(plan.x).toBe(1)
    expect(plan.y).toBe(0.9) // (right on the screen is up in a room turned a quarter)
  })

  it('moves a piece of furniture its grid step with the grid on, without putting it on a line', () => {
    const sofa = { id: 's1', type: 'sofa', label: 'Sofa', x: 1.02, y: 1, width: 1, depth: 1, height: 0.8 }
    const plan = planNudge(state([room({ furniture: [sofa] })], { selectedFurnitureId: 's1' }), 'ArrowRight', { unit: 'm', gridMetres: 0.05 })
    expect(plan.x).toBe(1.07)
  })
})

describe('stepWords', () => {
  it('says a press in the plan’s own kind of length', () => {
    expect(stepWords(0.0254, 'ft')).toBe('1 in')
    expect(stepWords(0.1524, 'ft')).toBe('6 in')
    expect(stepWords(0.381, 'ft')).toBe('1 ft 3 in')
    expect(stepWords(0.762, 'ft')).toBe('2 ft 6 in')
    expect(stepWords(0.3048, 'ft')).toBe('1 ft')
    expect(stepWords(0.01, 'm')).toBe('1 cm')
    expect(stepWords(0.25, 'm')).toBe('25 cm')
    expect(stepWords(1, 'm')).toBe('1 m')
  })

  it('lets a car or a tree be nudged out through the wall of its room, but not a long way off', () => {
    const car = { id: 'c1', type: 'car', label: 'Car', x: 0, y: 0.5, width: 4.4, depth: 1.8, height: 1.5 }
    const selected = state([room({ furniture: [car] })], { selectedFurnitureId: 'c1' })
    expect(planNudge(selected, 'ArrowLeft', { unit: 'm', shift: true }).x).toBe(-0.1)
    expect(planNudge(selected, 'ArrowDown', { unit: 'm', shift: true }).y).toBe(0.6)
    const far = state([room({ furniture: [{ ...car, x: -40 }] })], { selectedFurnitureId: 'c1' })
    expect(planNudge(far, 'ArrowLeft', { unit: 'm', shift: true }).same).toBe(true)
  })

})
